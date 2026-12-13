from rest_framework import serializers
from .models import Book

class BookSerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = ["id", "external_id", "title", "author", "description", "cover_url", "page_count", "mood_tags", "pacing", "length_bucket", "theme_tags", "content_notes"]

class PreferencesSerializer(serializers.Serializer):
    mood = serializers.CharField(max_length=40, required=False, allow_blank=True, default="")
    pacing = serializers.CharField(max_length=24, required=False, allow_blank=True, default="")
    length = serializers.CharField(max_length=24, required=False, allow_blank=True, default="")
    themes = serializers.ListField(child=serializers.CharField(max_length=40), required=False, default=list)
    avoid = serializers.ListField(child=serializers.CharField(max_length=40), required=False, default=list)
    limit = serializers.IntegerField(min_value=1, max_value=24, required=False, default=6)

class ImportSerializer(serializers.Serializer):
    books = BookSerializer(many=True)
