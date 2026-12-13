from django.contrib import admin
from .models import Book

@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    list_display = ("title", "author", "pacing", "length_bucket", "active")
    search_fields = ("title", "author")
    list_filter = ("pacing", "length_bucket", "active")
