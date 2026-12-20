from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("catalog", "0004_bookcomment_songbookpairing_songpairingvote"),
    ]

    operations = [
        migrations.DeleteModel(name="SongPairingVote"),
        migrations.DeleteModel(name="SongBookPairing"),
    ]
