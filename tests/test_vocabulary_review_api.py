import uuid
from datetime import date, datetime, timedelta, timezone
from unittest.mock import patch

from django.contrib import admin
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import RequestFactory, override_settings
from django.utils.dateparse import parse_datetime
from rest_framework.test import APIClient, APITestCase

from apps.accounts.models import UserProfile
from apps.accounts.session_auth import APP_SESSION_KEY
from apps.vocabulary.models import Vocabulary, VocabularyReviewHistory, VocabularyReviewSchedule
from apps.vocabulary.review_services import submit_review

VOCABULARY_URL = "/api/v1/vocabulary/"
REVIEW_URL = f"{VOCABULARY_URL}review/"
TODAY = date(2026, 1, 3)
START_OF_DAY = datetime(2026, 1, 2, 17, tzinfo=timezone.utc)
NOW = START_OF_DAY + timedelta(minutes=30)


class VocabularyReviewAPITests(APITestCase):
    def setUp(self):
        self.owner = get_user_model().objects.create_user(email="review-owner@example.com")
        self.other = get_user_model().objects.create_user(email="review-other@example.com")
        self.profile = UserProfile.objects.create(user=self.owner, timezone="Asia/Ho_Chi_Minh")
        self.client.force_authenticate(self.owner)
        now = patch("django.utils.timezone.now", return_value=NOW)
        self.addCleanup(now.stop)
        now.start()

    def word(self, text="recall", *, user=None, created_at=NOW - timedelta(days=1)):
        with patch("django.utils.timezone.now", return_value=created_at):
            return Vocabulary.objects.create(user=user or self.owner, word=text, meaning="meaning")

    def submit(self, word, *, rating="good", version=0, key=None):
        return self.client.post(
            f"{VOCABULARY_URL}{word.pk}/review/",
            {"rating": rating, "schedule_version": version},
            format="json",
            HTTP_IDEMPOTENCY_KEY=str(key or uuid.uuid4()),
        )

    def test_create_and_edit_keep_existing_vocabulary_contract(self):
        response = self.client.post(
            VOCABULARY_URL, {"word": "mutable", "meaning": "can change"}, format="json"
        )
        self.assertEqual(response.status_code, 201)
        self.assertNotIn("schedule_version", response.data)
        word = Vocabulary.objects.get(pk=response.data["id"])
        schedule = word.review_schedule
        self.assertEqual(schedule.next_review_on, TODAY + timedelta(days=1))

        updated = self.client.patch(
            f"{VOCABULARY_URL}{word.pk}/",
            {"meaning": "updated definition", "mastery_level": "familiar"},
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        schedule.refresh_from_db()
        self.assertEqual(schedule.version, 0)
        self.assertEqual(schedule.next_review_on, TODAY + timedelta(days=1))
        self.assertEqual(VocabularyReviewSchedule.objects.filter(vocabulary=word).count(), 1)

    def test_create_rolls_back_vocabulary_if_schedule_insert_fails(self):
        with patch.object(
            VocabularyReviewSchedule, "save", side_effect=IntegrityError("no insert")
        ):
            with self.assertRaisesRegex(IntegrityError, "no insert"):
                self.word()
        self.assertFalse(Vocabulary.objects.exists())

    def test_due_list_is_owner_scoped_and_has_stable_pagination(self):
        overdue = self.word("overdue", created_at=NOW - timedelta(days=4))
        first = self.word("today one")
        second = self.word("today two")
        self.word("foreign", user=self.other)
        self.word("tomorrow", created_at=NOW)
        ordered_ids = [str(overdue.pk), *sorted([str(first.pk), str(second.pk)])]

        for page, expected in enumerate(ordered_ids, 1):
            response = self.client.get(f"{REVIEW_URL}due/?page_size=1&page={page}")
            self.assertEqual(response.status_code, 200)
            self.assertIn("no-store", response.headers["Cache-Control"])
            self.assertEqual(response.data["count"], 3)
            self.assertEqual(response.data["results"][0]["id"], expected)
            self.assertEqual(response.data["results"][0]["schedule_version"], 0)
            self.assertEqual(bool(response.data["next"]), page < 3)

    def test_summary_distinguishes_due_overdue_and_distinct_reviews(self):
        overdue = self.word("overdue", created_at=START_OF_DAY - timedelta(days=3))
        today_word = self.word("yesterday", created_at=START_OF_DAY - timedelta(days=1))
        self.word("tomorrow", created_at=START_OF_DAY)
        foreign = self.word("foreign", user=self.other)
        for word, version, reviewed_at in [
            (overdue, 0, START_OF_DAY - timedelta(seconds=1)),
            (today_word, 0, START_OF_DAY),
            (today_word, 1, NOW),
            (overdue, 1, START_OF_DAY + timedelta(days=1)),
            (foreign, 0, NOW),
        ]:
            VocabularyReviewHistory.objects.create(
                vocabulary=word,
                rating="good",
                reviewed_at=reviewed_at,
                schedule_version=version,
                idempotency_key=uuid.uuid4(),
                next_review_on=TODAY + timedelta(days=7),
            )

        summary = self.client.get(f"{REVIEW_URL}summary/")
        self.assertEqual(summary.status_code, 200)
        self.assertEqual(
            summary.data["data"],
            {
                "user_id": str(self.owner.pk),
                "reminder_at": "2026-01-03T14:00:00Z",
                "notice_state": "unread",
                "date": TODAY.isoformat(),
                "timezone": "Asia/Ho_Chi_Minh",
                "server_now": "2026-01-02T17:30:00Z",
                "next_local_midnight_at": "2026-01-03T17:00:00Z",
                "due_today": 1,
                "overdue": 1,
                "due_total": 2,
                "yesterday_due_today": 1,
                "reviewed_today": 1,
            },
        )

    def test_reminder_is_local_21_even_on_short_and_long_days(self):
        self.profile.timezone = "America/New_York"
        self.profile.save()
        for month, day, utc_hour in [(3, 8, 1), (11, 1, 2)]:
            now = datetime(2026, month, day, 12, tzinfo=timezone.utc)
            with patch("django.utils.timezone.now", return_value=now):
                data = self.client.get(f"{REVIEW_URL}summary/").data["data"]
            expected = now.replace(day=day + 1, hour=utc_hour)
            self.assertEqual(parse_datetime(data["reminder_at"]), expected)

    @override_settings(
        CACHES={
            "default": {
                "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
                "LOCATION": "vocabulary-notice-claim",
            }
        }
    )
    def test_reminder_claim_read_and_review_are_independent_and_owner_scoped(self):
        word = self.word()
        self.word("foreign", user=self.other)
        UserProfile.objects.create(user=self.other, timezone="Asia/Ho_Chi_Minh")
        url = f"{REVIEW_URL}reminder/"
        body = {"user_id": str(self.owner.pk), "date": TODAY, "evening": False}

        def send(action, **changes):
            return self.client.post(url, {**body, "action": action, **changes}, format="json")

        def summary():
            return self.client.get(f"{REVIEW_URL}summary/").data["data"]

        self.assertEqual(send("invalid").status_code, 400)
        self.assertEqual(send("read", user_id=str(self.other.pk)).status_code, 409)
        self.assertEqual(send("read", date=TODAY - timedelta(days=1)).status_code, 409)
        self.assertEqual(send("claim", evening=True).status_code, 409)
        self.assertFalse(send("claim").data["data"]["show"])
        self.assertTrue(send("read").data["data"]["read"])
        self.assertEqual(summary()["notice_state"], "read")
        self.assertEqual(summary()["due_total"], 1)
        with patch("django.utils.timezone.now", return_value=START_OF_DAY + timedelta(hours=21)):
            self.assertEqual(summary()["notice_state"], "unread")
            self.assertEqual(send("read").status_code, 409)
            body["evening"] = True
            self.assertTrue(send("claim").data["data"]["show"])
            self.assertFalse(send("claim").data["data"]["show"])
            self.assertEqual(summary()["notice_state"], "shown")
            self.assertTrue(send("read").data["data"]["read"])
            self.assertFalse(send("claim").data["data"]["show"])
            self.assertEqual(summary()["notice_state"], "read")
            self.assertEqual(VocabularyReviewHistory.objects.count(), 0)
            self.assertEqual(self.submit(word).status_code, 201)
            self.assertEqual(summary()["due_total"], 0)
            self.client.force_authenticate(self.other)
            self.assertEqual(summary()["notice_state"], "unread")
            self.assertTrue(send("claim", user_id=str(self.other.pk)).data["data"]["show"])
        with patch("django.utils.timezone.now", return_value=START_OF_DAY + timedelta(days=1)):
            self.assertEqual(summary()["notice_state"], "unread")
            self.assertEqual(summary()["overdue"], 1)

    def test_no_reminder_for_empty_queue(self):
        self.word("foreign", user=self.other)
        with patch("django.utils.timezone.now", return_value=START_OF_DAY + timedelta(hours=21)):
            response = self.client.post(
                f"{REVIEW_URL}reminder/",
                {"user_id": str(self.owner.pk), "date": TODAY, "evening": True, "action": "claim"},
                format="json",
            )
        self.assertEqual(response.data["data"], {"show": False, "read": False})

    def test_timezone_change_rechecks_due_day_without_rewriting_schedule(self):
        word = self.word()
        self.assertEqual(self.client.get(f"{REVIEW_URL}due/").data["count"], 1)
        self.profile.timezone = "Pacific/Honolulu"
        self.profile.save(update_fields=["timezone"])
        self.assertEqual(self.client.get(f"{REVIEW_URL}due/").data["count"], 0)
        self.assertEqual(VocabularyReviewSchedule.objects.get(pk=word.pk).next_review_on, TODAY)

    def test_review_saves_rating_and_reschedules_from_actual_review_day(self):
        for rating, interval in (("again", 1), ("hard", 3), ("good", 7), ("easy", 14)):
            with self.subTest(rating=rating):
                word = self.word(rating, created_at=NOW - timedelta(days=9))
                response = self.submit(word, rating=rating)
                self.assertEqual(response.status_code, 201)
                next_day = TODAY + timedelta(days=interval)
                result = response.data["data"]
                self.assertEqual(result["next_review_on"], next_day.isoformat())
                self.assertEqual(result["schedule_version"], 1)
                saved = VocabularyReviewHistory.objects.get(pk=result["id"])
                word.refresh_from_db()
                self.assertEqual(saved.reviewed_at, NOW)
                self.assertEqual(saved.rating, rating)
                self.assertEqual(saved.schedule_version, 0)
                self.assertEqual(word.review_schedule.next_review_on, next_day)
                self.assertEqual(word.mastery_level, Vocabulary.MasteryLevel.NEW)
        self.assertEqual(self.client.get(f"{REVIEW_URL}due/").data["count"], 0)

    def test_retry_returns_same_result_and_rejects_conflicting_or_stale_writes(self):
        word = self.word()
        key = uuid.uuid4()
        created = self.submit(word, key=key)
        retry = self.submit(word, key=key)
        self.assertEqual(retry.status_code, 200)
        self.assertEqual(created.data, retry.data)
        conflict = self.submit(word, key=key, rating="easy")
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(conflict.data["error"]["code"], "idempotency_conflict")
        stale = self.submit(word)
        self.assertEqual(stale.status_code, 409)
        self.assertEqual(stale.data["error"]["code"], "review_version_conflict")
        self.assertEqual(word.review_history.count(), 1)

    def test_invalid_payload_or_future_schedule_does_not_create_history(self):
        word = self.word(created_at=NOW)
        response = self.submit(word)
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data["error"]["code"], "review_not_due")

        invalid = self.submit(word, rating="unknown", version=-1)
        self.assertEqual(invalid.status_code, 400)
        self.assertEqual(set(invalid.data["error"]["details"]), {"rating", "schedule_version"})
        bad_key = self.submit(word, key="not-a-uuid")
        self.assertEqual(bad_key.status_code, 400)
        self.assertEqual(bad_key.data["error"]["code"], "invalid_idempotency_key")
        self.assertFalse(word.review_history.exists())

    def test_history_is_private_and_delete_cascades_from_vocabulary(self):
        owner_word = self.word()
        other_word = self.word("foreign", user=self.other)
        self.assertEqual(self.submit(other_word).status_code, 404)
        result = self.submit(owner_word).data["data"]
        history = self.client.get(f"{REVIEW_URL}history/?page_size=1")
        self.assertEqual(history.status_code, 200)
        self.assertEqual(history.data["results"], [{**result, "word": "recall"}])
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(f"{REVIEW_URL}history/").data["count"], 0)
        self.assertEqual(self.submit(owner_word).status_code, 404)

        self.client.force_authenticate(self.owner)
        deleted = self.client.delete(f"{VOCABULARY_URL}{owner_word.pk}/")
        self.assertEqual(deleted.status_code, 204)
        self.assertFalse(VocabularyReviewSchedule.objects.filter(pk=owner_word.pk).exists())
        self.assertFalse(VocabularyReviewHistory.objects.filter(pk=result["id"]).exists())

    def test_database_rules_reject_duplicate_or_invalid_review_rows(self):
        word = self.word()
        key = uuid.uuid4()
        self.assertEqual(self.submit(word, key=key).status_code, 201)
        with self.assertRaises(IntegrityError), transaction.atomic():
            VocabularyReviewSchedule.objects.create(vocabulary=word, next_review_on=TODAY)
        for version, review_key, rating in [
            (0, uuid.uuid4(), "good"),
            (1, key, "good"),
            (2, uuid.uuid4(), "bogus"),
        ]:
            with self.assertRaises(IntegrityError), transaction.atomic():
                VocabularyReviewHistory.objects.create(
                    vocabulary=word,
                    schedule_version=version,
                    idempotency_key=review_key,
                    rating=rating,
                    next_review_on=TODAY,
                )
        self.assertEqual(word.review_history.count(), 1)

    def test_review_rolls_back_schedule_when_history_cannot_be_written(self):
        word = self.word()
        with patch.object(VocabularyReviewHistory, "save", side_effect=IntegrityError("no insert")):
            with self.assertRaisesRegex(IntegrityError, "no insert"):
                submit_review(
                    user=self.owner,
                    vocabulary_id=word.pk,
                    rating="good",
                    version=0,
                    key=uuid.uuid4(),
                )
        self.assertEqual(word.review_schedule.version, 0)
        self.assertEqual(word.review_schedule.next_review_on, TODAY)
        self.assertFalse(word.review_history.exists())

    def test_admin_allows_choosing_owner_on_add_only(self):
        word = self.word()
        model_admin = admin.site._registry[Vocabulary]
        request = RequestFactory().get("/admin/vocabulary/vocabulary/")
        request.user = self.owner
        self.assertIn("user", model_admin.get_form(request).base_fields)
        self.assertNotIn("user", model_admin.get_form(request, word).base_fields)

    def test_all_review_routes_require_authentication(self):
        word = self.word()
        self.client.force_authenticate(None)
        for endpoint in ("due/", "history/", "summary/"):
            self.assertEqual(self.client.get(f"{REVIEW_URL}{endpoint}").status_code, 401)
        self.assertEqual(self.submit(word).status_code, 401)
        self.assertEqual(self.client.post(f"{REVIEW_URL}reminder/", {}).status_code, 401)


class VocabularyReviewSessionTests(APITestCase):
    def test_session_write_enforces_csrf_and_summary_does_not_touch_idle(self):
        client = APIClient(enforce_csrf_checks=True)
        user = get_user_model().objects.create_user(
            email="review-session@example.com", password="QA-review-7535"
        )
        now = datetime.now(timezone.utc)
        with patch("django.utils.timezone.now", return_value=now - timedelta(days=1)):
            word = Vocabulary.objects.create(user=user, word="recall", meaning="remember")
        session_url = "/api/v1/auth/session/"
        csrf = client.get(session_url).data["data"]["csrf_token"]
        login = client.post(
            f"{session_url}login/",
            {"email": user.email, "password": "QA-review-7535"},
            format="json",
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(login.status_code, 200)
        csrf = login.data["data"]["csrf_token"]
        last_activity = client.session[APP_SESSION_KEY]["last_activity"]
        with patch("apps.accounts.session_auth._now", return_value=last_activity + 5):
            summary = client.get(f"{REVIEW_URL}summary/")
            data = summary.data["data"]
            body = {
                "user_id": str(user.pk),
                "date": data["date"],
                "evening": parse_datetime(data["server_now"])
                >= parse_datetime(data["reminder_at"]),
                "action": "read",
            }
            url = f"{REVIEW_URL}reminder/"
            self.assertEqual(client.post(url, body, format="json").status_code, 403)
            notice = client.post(url, body, format="json", HTTP_X_CSRFTOKEN=csrf)
            self.assertEqual(notice.status_code, 200)
            self.assertIn("no-store", notice.headers["Cache-Control"])
        self.assertEqual(summary.status_code, 200)
        self.assertIn("no-store", summary.headers["Cache-Control"])
        self.assertEqual(client.session[APP_SESSION_KEY]["last_activity"], last_activity)

        url = f"{VOCABULARY_URL}{word.pk}/review/"
        body = {"rating": "easy", "schedule_version": 0}
        headers = {"HTTP_IDEMPOTENCY_KEY": str(uuid.uuid4())}
        self.assertEqual(client.post(url, body, format="json", **headers).status_code, 403)
        accepted = client.post(url, body, format="json", HTTP_X_CSRFTOKEN=csrf, **headers)
        self.assertEqual(accepted.status_code, 201)
