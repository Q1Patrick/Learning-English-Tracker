import uuid
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.statistic.services import build_vocabulary_statistics
from apps.vocabulary.models import Vocabulary, VocabularyReviewHistory

URL = "/api/v1/statistic/vocabulary/"


class VocabularyStatisticsTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(email="stats-owner@example.com")
        self.other = get_user_model().objects.create_user(email="stats-other@example.com")
        self.client.force_authenticate(self.user)

    def word(self, name, level="new", owner=None):
        return Vocabulary.objects.create(
            user=owner or self.user, word=name, meaning="meaning", mastery_level=level
        )

    def rate(self, word, rating, version=0):
        VocabularyReviewHistory.objects.create(
            vocabulary=word,
            rating=rating,
            schedule_version=version,
            idempotency_key=uuid.uuid4(),
            next_review_on=timezone.now().date() + timedelta(days=1),
        )

    def test_read_only_and_authenticated(self):
        self.assertEqual(self.client.post(URL, {}).status_code, 405)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(URL).status_code, 401)

    def test_empty_and_private(self):
        for path in (URL, "/api/v1/statistic/dashboard/"):
            response = self.client.get(path)
            self.assertEqual(response.status_code, 200)
            self.assertIn("no-store", response.headers["Cache-Control"])
            self.assertIn("private", response.headers["Cache-Control"])
        self.assertEqual(
            self.client.get(URL).data,
            {
                "success": True,
                "data": {
                    "user_id": str(self.user.pk),
                    "total_words": 0,
                    "mastery": {"new": 0, "learning": 0, "familiar": 0, "mastered": 0},
                    "total_reviews": 0,
                    "ratings": {"again": 0, "hard": 0, "good": 0, "easy": 0},
                },
            },
        )

    def test_repeated_ratings_owner_filter_and_constant_query_count(self):
        self.rate(self.word("other", owner=self.other), "hard")
        repeated = self.word("repeated", "learning")
        for version, rating in enumerate(["again", "good", "easy", "hard", "good"]):
            self.rate(repeated, rating, version)
        for level in Vocabulary.MasteryLevel.values:
            self.word(level, level)
        with self.assertNumQueries(2):
            result = build_vocabulary_statistics(self.user)
        response = self.client.get(URL, {"user_id": self.other.pk})
        self.assertEqual(response.data["data"], result)
        self.assertEqual(result["total_words"], 5)
        self.assertEqual(result["mastery"], {"new": 1, "learning": 2, "familiar": 1, "mastered": 1})
        self.assertEqual(result["total_reviews"], 5)
        self.assertEqual(result["ratings"], {"again": 1, "hard": 1, "good": 2, "easy": 1})

    def test_legacy_level_does_not_disappear_from_word_count(self):
        self.word("imported", "legacy")
        self.word("new")
        data = self.client.get(URL).data["data"]
        self.assertEqual(data["total_words"], 2)
        self.assertEqual(data["mastery"]["new"], 1)
        self.assertEqual(data["mastery"]["unclassified"], 1)

    def test_rating_does_not_change_mastery_and_replay_counts_once(self):
        word = self.word("recall", "familiar")
        word.review_schedule.next_review_on = timezone.now().date() - timedelta(days=2)
        word.review_schedule.save()
        key = str(uuid.uuid4())
        for status in (201, 200):
            result = self.client.post(
                f"/api/v1/vocabulary/{word.pk}/review/",
                {"rating": "good", "schedule_version": 0},
                format="json",
                HTTP_IDEMPOTENCY_KEY=key,
            )
            self.assertEqual(result.status_code, status)
            data = self.client.get(URL).data["data"]
            self.assertEqual(data["ratings"]["good"], 1)
            self.assertEqual(data["mastery"]["familiar"], 1)
        word.delete()
        data = self.client.get(URL).data["data"]
        self.assertEqual((data["total_words"], data["total_reviews"]), (0, 0))
