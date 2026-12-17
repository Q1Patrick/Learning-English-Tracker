import uuid
from datetime import date, datetime, timedelta, timezone
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.db import IntegrityError
from django.test import SimpleTestCase
from rest_framework.test import APITestCase

from apps.accounts.models import UserProfile
from apps.vocabulary.models import Vocabulary, VocabularyReviewSchedule
from apps.vocabulary.review_scheduling import (
    VocabularyReviewRating,
    first_review_on,
    midnight_utc,
    next_review_on,
)

VOCABULARY_URL = "/api/v1/vocabulary/"
REVIEW_URL = f"{VOCABULARY_URL}review/"
MIDNIGHT = datetime(2026, 12, 12, 17, tzinfo=timezone.utc)  # Dec 13 in Vietnam


class ReviewSchedulingTests(SimpleTestCase):
    def test_first_date_uses_the_local_calendar_including_leap_day(self):
        created = datetime(2028, 2, 29, 4, 59, tzinfo=timezone.utc)
        self.assertEqual(first_review_on(created, ZoneInfo("America/New_York")), date(2028, 2, 29))
        self.assertEqual(first_review_on(created, ZoneInfo("Asia/Ho_Chi_Minh")), date(2028, 3, 1))

    def test_all_ratings_from_the_actual_review_day_across_new_year(self):
        expected = {"again": 1, "hard": 3, "good": 7, "easy": 14}
        self.assertCountEqual(VocabularyReviewRating.values, expected)
        for rating, day in expected.items():
            with self.subTest(rating=rating):
                self.assertEqual(next_review_on(date(2026, 12, 31), rating), date(2027, 1, day))
        with self.assertRaises(ValueError):
            next_review_on(date(2026, 12, 31), "unknown")

    def test_local_days_can_span_23_or_25_hours(self):
        zone = ZoneInfo("America/New_York")
        for day, hours in [(date(2026, 3, 8), 23), (date(2026, 11, 1), 25)]:
            with self.subTest(day=day):
                start = midnight_utc(day, zone)
                end = midnight_utc(next_review_on(day, "again"), zone)
                self.assertEqual(end - start, timedelta(hours=hours))


class ReviewCalendarAPITests(APITestCase):
    def setUp(self):
        self.owner = get_user_model().objects.create_user(email="calendar@example.com")
        UserProfile.objects.create(user=self.owner, timezone="Asia/Ho_Chi_Minh")
        self.client.force_authenticate(self.owner)

    def create_word(self, at, word="accomplish"):
        with patch("django.utils.timezone.now", return_value=at):
            response = self.client.post(
                VOCABULARY_URL,
                {"word": word, "meaning": "achieve", "mastery_level": "familiar"},
                format="json",
            )
        self.assertEqual(response.status_code, 201)
        return response.data["id"]

    def submit(self, word_id, *, rating="again", version=0, key=None):
        return self.client.post(
            f"{VOCABULARY_URL}{word_id}/review/",
            {"rating": rating, "schedule_version": version},
            HTTP_IDEMPOTENCY_KEY=str(key or uuid.uuid4()),
            format="json",
        )

    def assert_queue(self, ids, *, due_today, overdue=0, reviewed=0):
        due = self.client.get(f"{REVIEW_URL}due/")
        summary = self.client.get(f"{REVIEW_URL}summary/")
        self.assertEqual(due.status_code, 200)
        self.assertEqual(summary.status_code, 200)
        data = summary.data["data"]
        self.assertEqual([entry["id"] for entry in due.data["results"]], ids)
        self.assertEqual(data["due_total"], due.data["count"])
        self.assertEqual(data["due_today"], due_today)
        self.assertEqual(data["overdue"], overdue)
        self.assertEqual(data["reviewed_today"], reviewed)
        return data

    def change_zone(self, name):
        response = self.client.patch(
            "/api/v1/auth/me/", {"profile": {"timezone": name}}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        # As with a fresh authenticated request, discard the old profile relation.
        self.owner.refresh_from_db()

    def test_midnight_opens_only_yesterdays_word_and_early_review_is_rejected(self):
        before = MIDNIGHT - timedelta(microseconds=1)
        first = self.create_word(before)
        with patch("django.utils.timezone.now", return_value=before):
            data = self.assert_queue([], due_today=0)
            self.assertEqual(data["date"], "2026-12-12")
            self.assertEqual(data["next_local_midnight_at"], "2026-12-12T17:00:00Z")
            early = self.submit(first)
            self.assertEqual(early.status_code, 409)
            self.assertEqual(early.data["error"]["code"], "review_not_due")

        second = self.create_word(MIDNIGHT, "finish")
        with patch("django.utils.timezone.now", return_value=MIDNIGHT):
            data = self.assert_queue([first], due_today=1)
            self.assertEqual(data["yesterday_due_today"], 1)
            self.assertEqual(data["date"], "2026-12-13")
            self.assertEqual(self.submit(first).status_code, 201)
            self.assert_queue([], due_today=0, reviewed=1)
        with patch("django.utils.timezone.now", return_value=MIDNIGHT + timedelta(days=1)):
            data = self.assert_queue(sorted([first, second]), due_today=2)
            self.assertEqual(data["yesterday_due_today"], 1)

    def test_profile_change_affects_availability_and_submission_without_moving_the_date(self):
        word = self.create_word(MIDNIGHT - timedelta(hours=2))
        with patch("django.utils.timezone.now", return_value=MIDNIGHT):
            self.assert_queue([word], due_today=1)
            self.change_zone("Pacific/Honolulu")
            data = self.assert_queue([], due_today=0)
            self.assertEqual(data["date"], "2026-12-12")
            self.assertEqual(data["next_local_midnight_at"], "2026-12-13T10:00:00Z")
            self.assertEqual(self.submit(word).status_code, 409)
            schedule = VocabularyReviewSchedule.objects.get(pk=word)
            self.assertEqual((schedule.next_review_on, schedule.version), (date(2026, 12, 13), 0))

        # It is Dec 13 in Honolulu and already Dec 14 in the original zone.
        with patch("django.utils.timezone.now", return_value=MIDNIGHT + timedelta(days=1)):
            self.assert_queue([word], due_today=1)
            result = self.submit(word, rating="hard")
            self.assertEqual(result.status_code, 201)
            self.assertEqual(result.data["data"]["next_review_on"], "2026-12-16")
            self.assert_queue([], due_today=0, reviewed=1)

    def test_absence_and_reloading_keep_overdue_words_until_each_is_reviewed(self):
        older = self.create_word(MIDNIGHT - timedelta(days=60))
        newer = self.create_word(MIDNIGHT - timedelta(days=10), "complete")
        with patch("django.utils.timezone.now", return_value=MIDNIGHT):
            for _ in range(2):
                self.assert_queue([older, newer], due_today=0, overdue=2)
            self.assertEqual(self.client.get(f"{REVIEW_URL}history/").data["count"], 0)
            self.assertEqual(self.submit(older, rating="easy").status_code, 201)
            self.assert_queue([newer], due_today=0, overdue=1, reviewed=1)
        with patch("django.utils.timezone.now", return_value=MIDNIGHT + timedelta(days=14)):
            self.assert_queue([newer, older], due_today=1, overdue=1)

    def test_repeated_hour_does_not_open_a_second_round_before_local_midnight(self):
        self.change_zone("America/New_York")
        # Both 05:30 and 06:30 UTC map to 01:30 local on the day clocks go back.
        first_hour = datetime(2026, 11, 1, 5, 30, tzinfo=timezone.utc)
        word = self.create_word(first_hour - timedelta(days=1))
        with patch("django.utils.timezone.now", return_value=first_hour):
            self.assertEqual(self.submit(word).status_code, 201)
        midnight = datetime(2026, 11, 2, 5, tzinfo=timezone.utc)
        for instant in [first_hour + timedelta(hours=1), midnight - timedelta(seconds=1)]:
            with patch("django.utils.timezone.now", return_value=instant):
                data = self.assert_queue([], due_today=0, reviewed=1)
                self.assertEqual(data["next_local_midnight_at"], "2026-11-02T05:00:00Z")
                self.assertEqual(self.submit(word, version=1).status_code, 409)
        with patch("django.utils.timezone.now", return_value=midnight):
            self.assert_queue([word], due_today=1)

    def test_replaying_an_earlier_review_after_a_new_round_keeps_the_latest_schedule(self):
        word = self.create_word(MIDNIGHT - timedelta(days=1))
        key = uuid.uuid4()
        with patch("django.utils.timezone.now", return_value=MIDNIGHT):
            first = self.submit(word, key=key)
            self.assertEqual(first.status_code, 201)
        with patch("django.utils.timezone.now", return_value=MIDNIGHT + timedelta(days=1)):
            reused = self.submit(word, version=1, key=key)
            self.assertEqual(reused.status_code, 409)
            self.assertEqual(reused.data["error"]["code"], "idempotency_conflict")
            self.assert_queue([word], due_today=1)
            second = self.submit(word, version=1, rating="good")
            self.assertEqual(second.status_code, 201)
            replay = self.submit(word, key=key)
            self.assertEqual(replay.status_code, 200)
            self.assertEqual(replay.data, first.data)
            self.assert_queue([], due_today=0, reviewed=1)
            rows = self.client.get(f"{REVIEW_URL}history/").data["results"]
            self.assertEqual([row["schedule_version"] for row in rows], [2, 1])
        saved = Vocabulary.objects.get(pk=word)
        self.assertEqual(saved.mastery_level, "familiar")
        self.assertEqual(saved.review_schedule.next_review_on, date(2026, 12, 21))
        self.assertEqual(saved.review_schedule.version, 2)

    def test_retry_same_word_after_failed_schedule_insert_also_creates_schedule(self):
        word = Vocabulary(user=self.owner, word="retry", meaning="try again")
        with patch.object(VocabularyReviewSchedule, "save", side_effect=IntegrityError):
            with self.assertRaises(IntegrityError):
                word.save()
        self.assertFalse(Vocabulary.objects.filter(pk=word.pk).exists())
        with patch("django.utils.timezone.now", return_value=MIDNIGHT):
            word.save()
        schedule = VocabularyReviewSchedule.objects.get(pk=word.pk)
        self.assertEqual(schedule.next_review_on, date(2026, 12, 14))
        self.assertEqual(schedule.version, 0)

    def test_incomplete_import_is_reported_without_inventing_a_review(self):
        # An external bulk import can bypass the ordinary save hook.
        word = Vocabulary(user=self.owner, word="import", meaning="bring in")
        Vocabulary.objects.bulk_create([word])
        response = self.submit(word.pk)
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data["error"]["code"], "review_schedule_missing")
        self.assertFalse(word.review_history.exists())
