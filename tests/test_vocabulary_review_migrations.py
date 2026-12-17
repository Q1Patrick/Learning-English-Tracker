"""Exercise upgrade and rollback with rows created on the old schema."""

from datetime import date, datetime, timezone

from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase


class VocabularyReviewMigrationTests(TransactionTestCase):
    migrate_from = ("vocabulary", "0001_initial")
    migrate_schema = ("vocabulary", "0002_vocabulary_review")
    migrate_to = ("vocabulary", "0003_backfill_review_schedules")

    def migrate(self, target):
        executor = MigrationExecutor(connection)
        targets = [node for node in executor.loader.graph.leaf_nodes() if node[0] != "vocabulary"]
        targets.append(target)
        executor.migrate(targets)
        return executor.loader.project_state(targets).apps

    def setUp(self):
        self.addCleanup(self.migrate, self.migrate_to)
        self.legacy = self.migrate(self.migrate_from)

    def test_backfill_keeps_legacy_words_and_uses_profile_or_default_zone(self):
        user_model = self.legacy.get_model("accounts", "User")
        profile_model = self.legacy.get_model("accounts", "UserProfile")
        vocabulary_model = self.legacy.get_model("vocabulary", "Vocabulary")
        owners = {
            name: user_model.objects.create(email=f"legacy-review-{name}@example.com")
            for name in ("ny", "default", "invalid")
        }
        profile_model.objects.create(user=owners["ny"], timezone="America/New_York")
        profile_model.objects.create(user=owners["invalid"], timezone="Unsupported/Zone")
        words = vocabulary_model.objects.bulk_create(
            vocabulary_model(
                user=owners[name],
                word=f"legacy-{index}",
                meaning="preserve this",
                mastery_level="familiar",
            )
            for index, name in enumerate(["ny"] * 500 + ["default", "invalid"])
        )
        created_at = datetime(2026, 1, 2, 2, tzinfo=timezone.utc)
        vocabulary_model.objects.update(created_at=created_at)

        upgraded = self.migrate(self.migrate_to)
        schedules = upgraded.get_model("vocabulary", "VocabularyReviewSchedule")
        history = upgraded.get_model("vocabulary", "VocabularyReviewHistory")
        vocabulary = upgraded.get_model("vocabulary", "Vocabulary")
        self.assertEqual(vocabulary.objects.count(), 502)
        self.assertEqual(schedules.objects.count(), 502)
        self.assertEqual(schedules.objects.filter(version=0).count(), 502)
        self.assertFalse(history.objects.exists())
        for word, expected_date in [
            (words[0], date(2026, 1, 2)),
            (words[500], date(2026, 1, 3)),
            (words[501], date(2026, 1, 3)),
        ]:
            saved = vocabulary.objects.get(pk=word.pk)
            self.assertEqual(saved.user_id, word.user_id)
            self.assertEqual(saved.meaning, "preserve this")
            self.assertEqual(saved.created_at, created_at)
            self.assertEqual(saved.mastery_level, "familiar")
            self.assertEqual(schedules.objects.get(pk=word.pk).next_review_on, expected_date)

        # Reversing only the backfill preserves schedules written by the application.
        custom_due = date(2026, 1, 15)
        schedules.objects.filter(pk=words[0].pk).update(next_review_on=custom_due, version=2)
        self.migrate(self.migrate_schema)
        reapplied = self.migrate(self.migrate_to)
        schedules = reapplied.get_model("vocabulary", "VocabularyReviewSchedule")
        self.assertEqual(schedules.objects.count(), 502)
        self.assertEqual(schedules.objects.get(pk=words[0].pk).next_review_on, custom_due)
        self.assertEqual(schedules.objects.get(pk=words[0].pk).version, 2)

        rolled_back = self.migrate(self.migrate_from)
        base_vocabulary = rolled_back.get_model("vocabulary", "Vocabulary")
        self.assertEqual(base_vocabulary.objects.count(), 502)
        self.assertEqual(base_vocabulary.objects.get(pk=words[0].pk).meaning, "preserve this")
