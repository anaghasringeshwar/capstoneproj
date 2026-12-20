from django.db import models

class Book(models.Model):
    external_id = models.CharField(max_length=120, unique=True)
    title = models.CharField(max_length=240)
    author = models.CharField(max_length=180)
    description = models.TextField(blank=True)
    cover_url = models.URLField(blank=True)
    page_count = models.PositiveIntegerField(null=True, blank=True)
    mood_tags = models.JSONField(default=list, blank=True)
    pacing = models.CharField(max_length=24, default="steady")
    length_bucket = models.CharField(max_length=24, default="medium")
    theme_tags = models.JSONField(default=list, blank=True)
    content_notes = models.JSONField(default=list, blank=True)
    active = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["title"]

    def __str__(self):
        return f"{self.title} — {self.author}"


class ReaderShelfEntry(models.Model):
    user_id = models.CharField(max_length=80, db_index=True)
    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name="shelf_entries")
    saved_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-saved_at"]
        constraints = [models.UniqueConstraint(fields=["user_id", "book"], name="unique_reader_shelf_book")]


class ReaderPreference(models.Model):
    user_id = models.CharField(max_length=80, unique=True)
    preferences = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(auto_now=True)


class ReaderProfile(models.Model):
    AGE_RANGES = [
        ("18-24", "18–24"), ("25-34", "25–34"), ("35-44", "35–44"),
        ("45+", "45+"), ("prefer_not_to_say", "Prefer not to say"),
    ]
    user_id = models.CharField(max_length=80, unique=True)
    username = models.CharField(max_length=24, unique=True)
    display_name = models.CharField(max_length=80)
    age_range = models.CharField(max_length=24, choices=AGE_RANGES, blank=True)
    gender = models.CharField(max_length=40, blank=True)
    region = models.CharField(max_length=100, blank=True)
    favorite_themes = models.JSONField(default=list, blank=True)
    avoid_topics = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.display_name} (@{self.username})"


class BookComment(models.Model):
    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name="community_comments")
    user_id = models.CharField(max_length=80, db_index=True)
    username = models.CharField(max_length=24)
    body = models.TextField(max_length=800)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


