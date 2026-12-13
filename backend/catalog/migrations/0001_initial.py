from django.db import migrations, models

class Migration(migrations.Migration):
    initial = True
    dependencies = []
    operations = [
        migrations.CreateModel(
            name="Book",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("external_id", models.CharField(max_length=120, unique=True)),
                ("title", models.CharField(max_length=240)),
                ("author", models.CharField(max_length=180)),
                ("description", models.TextField(blank=True)),
                ("cover_url", models.URLField(blank=True)),
                ("page_count", models.PositiveIntegerField(blank=True, null=True)),
                ("mood_tags", models.JSONField(blank=True, default=list)),
                ("pacing", models.CharField(default="steady", max_length=24)),
                ("length_bucket", models.CharField(default="medium", max_length=24)),
                ("theme_tags", models.JSONField(blank=True, default=list)),
                ("content_notes", models.JSONField(blank=True, default=list)),
                ("active", models.BooleanField(default=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={"ordering": ["title"]},
        ),
    ]
