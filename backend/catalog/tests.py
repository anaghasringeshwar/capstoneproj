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
