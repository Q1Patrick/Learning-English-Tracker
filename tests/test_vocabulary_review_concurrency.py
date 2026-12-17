import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import close_old_connections, connections
from django.test import TransactionTestCase
from django.utils import timezone

from apps.vocabulary.models import Vocabulary, VocabularyReviewHistory, VocabularyReviewSchedule
from apps.vocabulary.review_services import submit_review
from common.exceptions import APIError


class VocabularyReviewConcurrencyTests(TransactionTestCase):
    def setUp(self):
        self.owner = get_user_model().objects.create_user(email="concurrent-review@example.com")
        self.word = Vocabulary.objects.create(user=self.owner, word="repeat", meaning="do again")
        VocabularyReviewSchedule.objects.filter(pk=self.word.pk).update(
            next_review_on=timezone.localdate() - timedelta(days=1)
        )

    def review_concurrently(self, keys, ratings=("good", "good")):
        barrier = threading.Barrier(2)

        def submit(key, rating):
            close_old_connections()
            try:
                owner = get_user_model().objects.get(pk=self.owner.pk)
                barrier.wait(timeout=5)
                result, created = submit_review(
                    user=owner, vocabulary_id=self.word.pk, rating=rating, version=0, key=key
                )
                return result.pk, created
            except APIError as error:
                return None, error.get_codes()
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            jobs = [pool.submit(submit, key, rating) for key, rating in zip(keys, ratings)]
            results = [job.result(timeout=10) for job in jobs]
        history = VocabularyReviewHistory.objects.get(vocabulary=self.word)
        schedule = VocabularyReviewSchedule.objects.get(pk=self.word.pk)
        self.assertEqual(schedule.version, 1)
        self.assertEqual(schedule.next_review_on, history.next_review_on)
        winner = next(index for index, (_, created) in enumerate(results) if created is True)
        self.assertEqual((history.rating, history.idempotency_key), (ratings[winner], keys[winner]))
        return results

    def test_same_key_returns_the_single_committed_review(self):
        key = uuid.uuid4()
        first, second = self.review_concurrently([key, key])
        self.assertEqual(first[0], second[0])
        self.assertCountEqual([first[1], second[1]], [True, False])

    def test_different_key_with_same_version_returns_conflict(self):
        first, second = self.review_concurrently([uuid.uuid4(), uuid.uuid4()])
        self.assertCountEqual([first[1], second[1]], [True, "review_version_conflict"])

    def test_same_key_with_different_ratings_returns_conflict(self):
        key = uuid.uuid4()
        first, second = self.review_concurrently([key, key], ("again", "easy"))
        self.assertCountEqual([first[1], second[1]], [True, "idempotency_conflict"])
