from rest_framework import serializers
from .models import Book, BookComment, ReaderPreference, ReaderProfile, ReaderShelfEntry

class BookSerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = ["id", "external_id", "title", "author", "description", "cover_url", "page_count", "mood_tags", "pacing", "length_bucket", "theme_tags", "content_notes"]
        # Catalogue imports are upserts: an existing external_id should be updated,
        # not rejected by ModelSerializer's automatic UniqueValidator.
        extra_kwargs = {"external_id": {"validators": []}}

class PreferencesSerializer(serializers.Serializer):
    mood = serializers.CharField(max_length=40, required=False, allow_blank=True, default="")
    pacing = serializers.CharField(max_length=24, required=False, allow_blank=True, default="")
    length = serializers.CharField(max_length=24, required=False, allow_blank=True, default="")
    themes = serializers.ListField(child=serializers.CharField(max_length=40), required=False, default=list)
    avoid = serializers.ListField(child=serializers.CharField(max_length=40), required=False, default=list)
    limit = serializers.IntegerField(min_value=1, max_value=24, required=False, default=6)

class ImportSerializer(serializers.Serializer):
    books = BookSerializer(many=True)


class ShelfEntrySerializer(serializers.ModelSerializer):
    book = BookSerializer(read_only=True)
    external_id = serializers.CharField(write_only=True)

    class Meta:
        model = ReaderShelfEntry
        fields = ["id", "book", "external_id", "saved_at"]
        read_only_fields = ["id", "book", "saved_at"]

    def validate_external_id(self, value):
        try:
            return Book.objects.get(external_id=value, active=True)
        except Book.DoesNotExist as exc:
            raise serializers.ValidationError("That book is not in the active catalogue.") from exc


class ReaderPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReaderPreference
        fields = ["preferences", "updated_at"]
        read_only_fields = ["updated_at"]


class ReaderProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReaderProfile
        fields = ["username", "display_name", "age_range", "gender", "region", "favorite_themes", "avoid_topics", "updated_at"]
        read_only_fields = ["updated_at"]

    def validate_username(self, value):
        value = value.strip().lower().lstrip("@").replace(" ", "")
        if not value or len(value) > 24 or not value.replace("_", "").replace(".", "").isalnum():
            raise serializers.ValidationError("Use 1–24 letters, numbers, dots, or underscores.")
        request = self.context.get("request")
        current_user = getattr(getattr(request, "user", None), "id", None)
        if ReaderProfile.objects.filter(username__iexact=value).exclude(user_id=current_user).exists():
            raise serializers.ValidationError("That username is already taken.")
        return value


class BookCommentSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookComment
        fields = ["id", "username", "body", "created_at"]
        read_only_fields = fields


