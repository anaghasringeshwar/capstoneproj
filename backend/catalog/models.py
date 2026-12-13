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
