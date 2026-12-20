import hashlib
import json
import logging
import os
import random
import re
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from django.core.cache import cache
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from .models import Book, BookComment, ReaderPreference, ReaderProfile, ReaderShelfEntry
from .serializers import BookCommentSerializer, BookSerializer, PreferencesSerializer, ImportSerializer, ReaderPreferenceSerializer, ReaderProfileSerializer, ShelfEntrySerializer
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import permission_classes

logger = logging.getLogger(__name__)

MOOD_SEARCH_TERMS = {
    "cozy": ["cozy", "comforting", "heartwarming", "feel good"],
    "curious": ["mystery", "intriguing", "thought provoking", "discovery"],
    "hopeful": ["hopeful", "uplifting", "inspiring", "resilience"],
    "dreamy": ["dreamlike", "whimsical", "magical", "fantasy"],
    "tense": ["suspense", "thriller", "page turning", "high stakes"],
    "funny": ["funny", "humor", "comedy", "witty"],
}
MOOD_TEXT = {
    "cozy": ["cozy", "comfort", "heartwarming", "feel-good", "feel good", "gentle", "warm"],
    "curious": ["mystery", "intriguing", "thought-provoking", "thought provoking", "discovery", "investigation", "ideas"],
    "hopeful": ["hope", "hopeful", "uplifting", "inspiring", "resilience", "second chance", "optimism"],
    "dreamy": ["dream", "dreamlike", "whimsical", "magical", "fantasy", "wonder", "enchanted"],
    "tense": ["suspense", "thriller", "high-stakes", "high stakes", "danger", "chase", "page-turning", "page turning"],
    "funny": ["humor", "humour", "funny", "comedy", "comic", "witty", "satire"],
}
THEME_TERMS = {
    "friendship": ["friendship", "friends", "companions"],
    "found family": ["found family", "chosen family", "community"],
    "mystery": ["mystery", "detective", "crime", "investigation"],
    "nature": ["nature", "ecology", "wildlife", "environment"],
    "magic": ["magic", "magical", "witch", "wizard", "fantasy"],
    "space": ["space", "astronaut", "galaxy", "planet", "cosmic"],
    "starting over": ["starting over", "second chance", "new beginning", "fresh start"],
    "history": ["history", "historical", "historic"],
    "growth": ["personal growth", "self-help", "self help", "habits", "resilience"],
    "love": ["love", "romance", "romantic", "relationship"],
    "technology": ["technology", "artificial intelligence", "computer", "robot", "tech"],
    "wonder": ["wonder", "imagination", "whimsical", "marvel"],
}
PACE_TERMS = {
    "fast": ["thriller", "suspense", "action", "page-turning", "page turning", "race against time"],
    "slow": ["reflective", "contemplative", "meditative", "quiet", "essay", "lyrical"],
}
CONTENT_NOTE_TERMS = ["grief", "violence", "illness", "war", "abuse", "family violence"]


def _contains_any(text, terms):
    return any(term in text for term in terms)


def _book_from_google(volume):
    info = volume.get("volumeInfo") or {}
    title = str(info.get("title") or "").strip()
    authors = info.get("authors") or []
    author = ", ".join(str(name) for name in authors).strip() or "Unknown author"
    if not title:
        return None
    description = str(info.get("description") or "")[:12000]
    categories = [str(category).split("/")[-1].strip().lower() for category in (info.get("categories") or [])]
    search_text = " ".join([title, description, *categories]).lower()
    moods = [mood for mood, terms in MOOD_TEXT.items() if _contains_any(search_text, terms)]
    themes = [theme for theme, terms in THEME_TERMS.items() if _contains_any(search_text, terms)]
    themes.extend(category for category in categories if category and category not in themes)
    themes = list(dict.fromkeys(themes))[:20]
    notes = [term for term in CONTENT_NOTE_TERMS if _contains_any(search_text, [term])]
    pages = info.get("pageCount")
    try:
        pages = int(pages) if pages is not None and int(pages) > 0 else None
    except (TypeError, ValueError):
        pages = None
    length_bucket = "short" if pages and pages <= 250 else "long" if pages and pages >= 420 else "medium"
    pacing = "fast" if _contains_any(search_text, PACE_TERMS["fast"]) else "slow" if _contains_any(search_text, PACE_TERMS["slow"]) else "steady"
    cover = (info.get("imageLinks") or {}).get("thumbnail", "")
    if cover.startswith("http://"):
        cover = "https://" + cover[7:]
    if len(cover) > 200:
        cover = ""
    external_id = "google-" + re.sub(r"[^A-Za-z0-9_-]", "", str(volume.get("id", "")))
    if len(external_id) <= 7:
        return None
    book, _ = Book.objects.update_or_create(
        external_id=external_id[:120],
        defaults={
            "title": title[:240], "author": author[:180], "description": description,
            "cover_url": cover, "page_count": pages,
            "mood_tags": moods, "pacing": pacing, "length_bucket": length_bucket,
            "theme_tags": themes, "content_notes": notes, "active": True,
        },
    )
    return book


def search_google_books(prefs, start_index=0):
    """Fetch up to 40 catalogue candidates; return None if the provider request fails."""
    query_parts = ["subject:fiction"]
    mood = prefs.get("mood", "").lower()
    if mood:
        query_parts.append(MOOD_SEARCH_TERMS.get(mood, [mood])[0])
    for theme in prefs.get("themes", [])[:3]:
        query_parts.append(theme.lower())
    if prefs.get("pacing") == "fast":
        query_parts.append("fast-paced")
    elif prefs.get("pacing") == "slow":
        query_parts.append("reflective")
    params = {"q": " ".join(dict.fromkeys(query_parts)), "maxResults": 40, "orderBy": "relevance", "printType": "books"}
    if start_index:
        params["startIndex"] = start_index
    api_key = os.getenv("GOOGLE_BOOKS_API_KEY", "").strip()
    if not api_key:
        logger.warning("Google Books API key is not configured; using the local catalogue")
        return None
    params["key"] = api_key
    url = "https://www.googleapis.com/books/v1/volumes?" + urlencode(params)
    try:
        request = Request(url, headers={"Accept": "application/json", "User-Agent": "ReadNext/1.0 (book discovery)"})
        with urlopen(request, timeout=8) as response:
            data = json.loads(response.read().decode("utf-8"))
        candidates = []
        for index, volume in enumerate(data.get("items", [])):
            book = _book_from_google(volume)
            if book:
                candidates.append((book, index))
        return candidates
    except HTTPError as exc:
        logger.warning("Google Books returned HTTP %s; using local catalogue", exc.code)
        return None
    except (URLError, TimeoutError, OSError, ValueError) as exc:
        logger.warning("Google Books request failed (%s); using local catalogue", type(exc).__name__)
        return None

@api_view(["GET"])
def health(request):
    return Response({"status": "ok", "service": "readnext-api", "time": timezone.now().isoformat()})

@api_view(["GET"])
def books(request):
    qs = Book.objects.filter(active=True)
    query = request.query_params.get("q", "").strip()
    if query:
        qs = qs.filter(title__icontains=query) | qs.filter(author__icontains=query)
    return Response(BookSerializer(qs.distinct()[:100], many=True).data)

def score_book(book, prefs):
    mood = prefs.get("mood", "").lower()
    pacing = prefs.get("pacing", "").lower()
    length = prefs.get("length", "").lower()
    themes = {x.lower() for x in prefs.get("themes", [])}
    avoid = {x.lower() for x in prefs.get("avoid", [])}
    book_moods = {x.lower() for x in book.mood_tags}
    book_themes = {x.lower() for x in book.theme_tags}
    book_notes = {x.lower() for x in book.content_notes}
    if avoid & (book_themes | book_notes):
        return None, []
    reasons, score = [], 0
    if mood and mood in book_moods:
        score += 4; reasons.append(f"fits your {mood} mood")
    matching_themes = themes & book_themes
    if matching_themes:
        score += 3 * len(matching_themes)
        reasons.append("explores " + ", ".join(sorted(matching_themes)))
    if pacing and pacing == book.pacing.lower():
        score += 2; reasons.append(f"has a {pacing} pace")
    if length and length == book.length_bucket.lower():
        score += 2; reasons.append(f"is a {length} read")
    if not reasons:
        reasons.append("a good title to explore from the catalogue")
    return score, reasons

@api_view(["POST"])
def recommendations(request):
    serializer = PreferencesSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    prefs = serializer.validated_data
    provider_mode = "google" if os.getenv("GOOGLE_BOOKS_API_KEY", "").strip() else "local"
    cache_key = "rec:google-v1:" + provider_mode + ":" + hashlib.sha256(json.dumps(prefs, sort_keys=True).encode()).hexdigest()
    cached = cache.get(cache_key)
    if cached is not None:
        return Response(cached)
    google_response = search_google_books(prefs)
    google_candidates = google_response or []
    candidate_rows = list(google_candidates)
    seen_ids = {book.external_id for book, _ in candidate_rows}
    local_books = list(Book.objects.filter(active=True))
    for index, book in enumerate(local_books):
        if book.external_id not in seen_ids:
            candidate_rows.append((book, 40 + index))
    ranked = []
    for book, search_rank in candidate_rows:
        score, reasons = score_book(book, prefs)
        if score is not None:
            # Search relevance helps separate books whose metadata has few tags;
            # explicit mood/theme matches still carry more weight.
            score += max(0, 3 - search_rank // 10) if search_rank < 40 else 0
            if mood := prefs.get("mood"):
                if not any(reason.startswith("fits your ") for reason in reasons):
                    reasons = [reason for reason in reasons if reason != "a good title to explore from the catalogue"]
                    reasons.append(f"surfaced in Google Books for your {mood} mood search" if search_rank < 40 else f"a ReadNext catalogue discovery for your {mood} mood")
            elif reasons == ["a good title to explore from the catalogue"] and search_rank < 40:
                matched_choices = ", ".join(prefs.get("themes", [])) or prefs.get("pacing") or prefs.get("length") or "reading choices"
                reasons = [f"surfaced in Google Books for your {matched_choices} search"]
            if search_rank >= 40 and google_response is None:
                reasons.append("Google Books was unavailable, so this came from the ReadNext sample shelf")
            elif search_rank >= 40 and not google_candidates:
                reasons.append("no Google Books match was found, so this came from the ReadNext sample shelf")
            ranked.append((score, search_rank, book, reasons))
    ranked.sort(key=lambda row: (-row[0], row[1], row[2].title.casefold()))
    payload = [{**BookSerializer(book).data, "score": score, "reasons": reasons} for score, _, book, reasons in ranked[:prefs["limit"]]]
    cache.set(cache_key, payload, 300)
    return Response(payload)


@api_view(["GET"])
def spin_recommendation(request):
    excluded = set(request.query_params.get("exclude", "").split(",")[:300])
    avoid = [topic.strip().lower() for topic in request.query_params.get("avoid", "").split(",") if topic.strip()]
    prefs = {"mood": "", "pacing": "", "length": "", "themes": [], "avoid": avoid}
    candidates = []
    if os.getenv("GOOGLE_BOOKS_API_KEY", "").strip():
        offsets = [random.randrange(0, 26) * 40 for _ in range(3)] + [0]
        for offset in offsets:
            results = search_google_books(prefs, start_index=offset) or []
            candidate_ids = {candidate[0].external_id for candidate in candidates}
            for book, _ in results:
                if book.external_id in excluded or book.external_id in candidate_ids:
                    continue
                score, reasons = score_book(book, prefs)
                if score is not None:
                    candidates.append((book, score, reasons))
                    candidate_ids.add(book.external_id)
            if len(candidates) >= 6:
                break

    local_books = list(Book.objects.filter(active=True).exclude(external_id__in=excluded))
    candidate_ids = {candidate[0].external_id for candidate in candidates}
    for book in local_books:
        if len(candidates) >= 6:
            break
        if book.external_id in candidate_ids:
            continue
        score, reasons = score_book(book, prefs)
        if score is not None:
            candidates.append((book, score, reasons))
            candidate_ids.add(book.external_id)

    if not candidates:
        return Response({"detail": "You’ve spun through all the current picks. Reset the wheel for another round."}, status=status.HTTP_404_NOT_FOUND)
    random.shuffle(candidates)
    options = []
    for book, score, reasons in candidates[:6]:
        why = reasons if reasons and reasons != ["a good title to explore from the catalogue"] else ["A random pick from the ReadNext catalogue"]
        options.append({**BookSerializer(book).data, "score": score, "reasons": why})
    return Response({"options": options})

@api_view(["POST"])
def import_catalog(request):
    expected = os.getenv("CATALOG_IMPORT_TOKEN", "")
    if not expected or request.headers.get("X-Catalog-Token") != expected:
        return Response({"detail": "Invalid catalogue token."}, status=status.HTTP_403_FORBIDDEN)
    serializer = ImportSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    count = 0
    for item in serializer.validated_data["books"]:
        external_id = item.pop("external_id")
        Book.objects.update_or_create(external_id=external_id, defaults=item)
        count += 1
    cache.clear()
    return Response({"imported": count})


@api_view(["GET", "POST", "DELETE"])
@permission_classes([IsAuthenticated])
def shelf(request):
    user_id = request.user.id
    if request.method == "GET":
        entries = ReaderShelfEntry.objects.filter(user_id=user_id).select_related("book")
        return Response(ShelfEntrySerializer(entries, many=True).data)
    if request.method == "POST":
        serializer = ShelfEntrySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        entry, _ = ReaderShelfEntry.objects.get_or_create(user_id=user_id, book=serializer.validated_data["external_id"])
        return Response(ShelfEntrySerializer(entry).data, status=status.HTTP_201_CREATED)
    external_id = request.data.get("external_id", "")
    deleted, _ = ReaderShelfEntry.objects.filter(user_id=user_id, book__external_id=external_id).delete()
    return Response({"deleted": bool(deleted)})


@api_view(["GET", "PUT"])
@permission_classes([IsAuthenticated])
def reader_preferences(request):
    user_id = request.user.id
    if request.method == "GET":
        row = ReaderPreference.objects.filter(user_id=user_id).first()
        return Response({"preferences": row.preferences if row else {}})
    serializer = ReaderPreferenceSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    row, _ = ReaderPreference.objects.update_or_create(user_id=user_id, defaults={"preferences": serializer.validated_data["preferences"]})
    return Response(ReaderPreferenceSerializer(row).data)


@api_view(["GET", "PUT"])
@permission_classes([IsAuthenticated])
def reader_profile(request):
    user_id = request.user.id
    row = ReaderProfile.objects.filter(user_id=user_id).first()
    if request.method == "GET":
        return Response({"profile": ReaderProfileSerializer(row).data if row else None, "is_complete": row is not None})
    serializer = ReaderProfileSerializer(instance=row, data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    profile, _ = ReaderProfile.objects.update_or_create(user_id=user_id, defaults=serializer.validated_data)
    return Response({"profile": ReaderProfileSerializer(profile).data, "is_complete": True})


def reader_name(user_id):
    profile = ReaderProfile.objects.filter(user_id=user_id).only("username").first()
    return profile.username if profile else f"reader-{str(user_id)[:8]}"


@api_view(["GET", "POST"])
def book_comments(request, external_id):
    book = Book.objects.filter(external_id=external_id, active=True).first()
    if not book:
        return Response({"detail": "Book not found."}, status=status.HTTP_404_NOT_FOUND)
    if request.method == "GET":
        comments = BookComment.objects.filter(book=book)[:100]
        return Response(BookCommentSerializer(comments, many=True).data)
    if not request.user or not getattr(request.user, "is_authenticated", False):
        return Response({"detail": "Sign in to join the conversation."}, status=status.HTTP_401_UNAUTHORIZED)
    body = str(request.data.get("body", "")).strip()
    if not body or len(body) > 800:
        return Response({"body": ["Write 1 to 800 characters."]}, status=status.HTTP_400_BAD_REQUEST)
    comment = BookComment.objects.create(book=book, user_id=request.user.id, username=reader_name(request.user.id), body=body)
    return Response(BookCommentSerializer(comment).data, status=status.HTTP_201_CREATED)


@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def delete_comment(request, comment_id):
    comment = BookComment.objects.filter(pk=comment_id, user_id=request.user.id).first()
    if not comment:
        return Response({"detail": "Comment not found or it is not yours to delete."}, status=status.HTTP_404_NOT_FOUND)
    comment.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


