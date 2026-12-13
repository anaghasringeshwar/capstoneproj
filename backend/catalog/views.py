import hashlib
import json
import os
from django.core.cache import cache
from django.http import JsonResponse
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from .models import Book, ReaderPreference, ReaderShelfEntry
from .serializers import BookSerializer, PreferencesSerializer, ImportSerializer, ReaderPreferenceSerializer, ShelfEntrySerializer
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import permission_classes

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
    cache_key = "rec:" + hashlib.sha256(json.dumps(prefs, sort_keys=True).encode()).hexdigest()
    cached = cache.get(cache_key)
    if cached is not None:
        return Response(cached)
    ranked = []
    for book in Book.objects.filter(active=True):
        score, reasons = score_book(book, prefs)
        if score is not None:
            ranked.append((score, book, reasons))
    ranked.sort(key=lambda row: (-row[0], row[1].title.casefold()))
    payload = [{**BookSerializer(book).data, "score": score, "reasons": reasons} for score, book, reasons in ranked[:prefs["limit"]]]
    cache.set(cache_key, payload, 300)
    return Response(payload)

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
