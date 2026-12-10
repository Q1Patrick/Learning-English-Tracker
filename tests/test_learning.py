"""Study session API permissions and input boundaries."""

from datetime import datetime, timezone

from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from apps.accounts.models import UserProfile
from apps.learning.models import StudySession

User = get_user_model()


class StudySessionAPITests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(email="sessions@example.com")
        self.other = User.objects.create_user(email="other-sessions@example.com")
        self.client.force_authenticate(self.user)
        self.url = "/api/v1/study-sessions/"
        self.session = StudySession.objects.create(
            user=self.user, activity_type="reading", duration_minutes=20
        )
        self.other_session = StudySession.objects.create(
            user=self.other, activity_type="speaking", duration_minutes=30
        )

    def test_list_only_contains_owned_sessions(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["timezone"], "Asia/Ho_Chi_Minh")
        self.assertEqual(response.data["results"][0]["id"], str(self.session.pk))

    def test_other_users_session_is_not_readable_or_editable(self):
        url = f"{self.url}{self.other_session.pk}/"
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(
            self.client.patch(url, {"duration_minutes": 99}, format="json").status_code,
            404,
        )
        self.assertEqual(self.client.delete(url).status_code, 404)
        self.other_session.refresh_from_db()
        self.assertEqual(self.other_session.duration_minutes, 30)

    def test_create_assigns_current_user(self):
        response = self.client.post(
            self.url,
            {"user": self.other.pk, "activity_type": "writing", "duration_minutes": 15},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(StudySession.objects.get(pk=response.data["id"]).user_id, self.user.pk)

    def test_invalid_duration_and_score_are_rejected(self):
        for extra in ({"duration_minutes": 0}, {"score": 101}):
            with self.subTest(extra=extra):
                data = {"activity_type": "reading", "duration_minutes": 10, **extra}
                response = self.client.post(self.url, data, format="json")
                self.assertEqual(response.status_code, 400)
        self.assertEqual(StudySession.objects.filter(user=self.user).count(), 1)

    def test_local_study_time_is_stored_as_utc_and_filtered_by_profile_date(self):
        UserProfile.objects.create(user=self.user, timezone="Asia/Ho_Chi_Minh")
        payload = {
            "activity_type": "writing",
            "duration_minutes": 720,
            "score": 0,
            "notes": "Local day starts before UTC day",
            "studied_at_local": "2026-12-09T00:15",
        }
        response = self.client.post(self.url, payload, format="json")
        self.assertEqual(response.status_code, 201)
        record = StudySession.objects.get(pk=response.data["id"])
        self.assertEqual(record.user_id, self.user.pk)
        self.assertEqual(record.studied_at, datetime(2026, 12, 8, 17, 15, tzinfo=timezone.utc))
        self.assertEqual(record.score, 0)
        self.assertNotIn("studied_at_local", response.data)
        results = self.client.get(
            self.url,
            {"date_from": "2026-12-09", "date_to": "2026-12-09", "activity_type": "writing"},
        )
        self.assertEqual(results.data["timezone"], "Asia/Ho_Chi_Minh")
        self.assertEqual([item["id"] for item in results.data["results"]], [str(record.pk)])

    def test_unavailable_or_ambiguous_local_times_are_rejected(self):
        UserProfile.objects.create(user=self.user, timezone="America/New_York")
        for when in ("2026-03-08T02:30", "2026-11-01T01:30"):
            with self.subTest(when=when):
                response = self.client.post(
                    self.url,
                    {"activity_type": "reading", "duration_minutes": 1, "studied_at_local": when},
                    format="json",
                )
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response.data["error"]["code"], "invalid_local_time")
                self.assertIn("studied_at_local", response.data["error"]["details"])
        self.assertEqual(StudySession.objects.filter(user=self.user).count(), 1)

    def test_timestamp_contract_and_patch_without_time_are_preserved(self):
        UserProfile.objects.create(user=self.user, timezone="America/New_York")
        payload = {
            "activity_type": "reading",
            "duration_minutes": 1,
            "studied_at": "2026-11-01T01:30:42-05:00",
            "score": 100,
        }
        response = self.client.post(self.url, payload, format="json")
        self.assertEqual(response.status_code, 201)
        record = StudySession.objects.get(pk=response.data["id"])
        edited = self.client.patch(f"{self.url}{record.pk}/", {"score": None}, format="json")
        self.assertEqual(edited.status_code, 200)
        record.refresh_from_db()
        self.assertEqual(record.studied_at, datetime(2026, 11, 1, 6, 30, 42, tzinfo=timezone.utc))
        self.assertIsNone(record.score)
        rejected = self.client.post(
            self.url, {**payload, "studied_at_local": "2026-12-09T00:15"}, format="json"
        )
        self.assertEqual(rejected.status_code, 400)

    def test_authentication_is_required(self):
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get(self.url).status_code, 401)
