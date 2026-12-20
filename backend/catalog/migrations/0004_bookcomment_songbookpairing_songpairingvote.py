# Community discussions and reader-created song-to-book matches.
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("catalog", "0003_readerprofile"),
    ]

    operations = [
        migrations.CreateModel(
            name="BookComment",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("user_id", models.CharField(db_index=True, max_length=80)),
                ("username", models.CharField(max_length=24)),
                ("body", models.TextField(max_length=800)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("book", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="community_comments", to="catalog.book")),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="SongBookPairing",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("song_title", models.CharField(max_length=180)),
                ("artist", models.CharField(blank=True, max_length=180)),
                ("vibe", models.CharField(choices=[("cozy", "Cozy"), ("curious", "Curious"), ("hopeful", "Hopeful"), ("dreamy", "Dreamy"), ("tense", "Tense"), ("funny", "Funny")], max_length=24)),
                ("reason", models.CharField(blank=True, max_length=300)),
                ("user_id", models.CharField(db_index=True, max_length=80)),
                ("username", models.CharField(max_length=24)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("book", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="song_pairings", to="catalog.book")),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="SongPairingVote",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("user_id", models.CharField(db_index=True, max_length=80)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("pairing", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="votes", to="catalog.songbookpairing")),
            ],
            options={"constraints": [models.UniqueConstraint(fields=("pairing", "user_id"), name="unique_song_pairing_vote")]},
        ),
    ]
