import json
from unittest.mock import patch
from django.test import TestCase
from rest_framework.test import APIClient
from .models import Book

class RecommendationApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        Book.objects.create(external_id="cozy-match", title="A Cozy Book", author="A. Reader", mood_tags=["cozy"], pacing="steady", length_bucket="short", theme_tags=["friendship"], content_notes=[])
        Book.objects.create(external_id="excluded-match", title="A Tense Book", author="B. Reader", mood_tags=["cozy"], pacing="fast", length_bucket="short", theme_tags=["friendship"], content_notes=["violence"])

    def test_recommendations_explain_matches_and_apply_exclusions(self):
        response = self.client.post("/api/recommendations/", {"mood": "cozy", "themes": ["friendship"], "avoid": ["violence"], "limit": 6}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["external_id"], "cozy-match")
        self.assertTrue(response.data[0]["reasons"])

    def test_health_endpoint_reports_service(self):
        response = self.client.get("/api/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "ok")

    @patch.dict("os.environ", {"CATALOG_IMPORT_TOKEN": "test-import-token"})
    def test_catalog_import_updates_existing_books(self):
        self.client.credentials(HTTP_X_CATALOG_TOKEN="test-import-token")
        response = self.client.post("/api/catalog/import/", {"books": [{
            "external_id": "cozy-match", "title": "Updated cozy title", "author": "A. Reader",
            "description": "Updated from the catalogue", "page_count": 220,
            "mood_tags": ["cozy"], "pacing": "steady", "length_bucket": "short",
            "theme_tags": ["friendship"], "content_notes": [],
        }]}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["imported"], 1)
        self.assertEqual(Book.objects.get(external_id="cozy-match").title, "Updated cozy title")

    def test_account_shelf_requires_sign_in(self):
        response = self.client.get("/api/me/shelf/")
        self.assertEqual(response.status_code, 401)

    @patch.dict("os.environ", {"SUPABASE_URL": "https://example.supabase.co", "SUPABASE_ANON_KEY": "public-test-key"})
    @patch("catalog.authentication.urlopen")
    def test_signed_in_reader_can_save_and_read_shelf(self, mock_urlopen):
        class FakeResponse:
            def __enter__(self): return self
            def __exit__(self, *args): return False
            def read(self): return json.dumps({"id": "reader-123", "email": "reader@example.com"}).encode()
        mock_urlopen.return_value = FakeResponse()
        self.client.credentials(HTTP_AUTHORIZATION="Bearer test-access-token")
        saved = self.client.post("/api/me/shelf/", {"external_id": "cozy-match"}, format="json")
        self.assertEqual(saved.status_code, 201)
        listed = self.client.get("/api/me/shelf/")
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(listed.data[0]["book"]["external_id"], "cozy-match")
        saved = self.client.put("/api/me/preferences/", {"preferences": {"mood": "cozy", "themes": ["friendship"]}}, format="json")
        self.assertEqual(saved.status_code, 200)
        loaded = self.client.get("/api/me/preferences/")
        self.assertEqual(loaded.data["preferences"]["mood"], "cozy")
