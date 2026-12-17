"""Review dates are calendar days in the learner's profile time zone."""

from datetime import date, datetime, time, timedelta, tzinfo
from datetime import timezone as datetime_timezone

from django.db import models
from django.utils import timezone


class VocabularyReviewRating(models.TextChoices):
    AGAIN = "again", "Again"
    HARD = "hard", "Hard"
    GOOD = "good", "Good"
    EASY = "easy", "Easy"


INTERVAL_DAYS = {
    VocabularyReviewRating.AGAIN: 1,
    VocabularyReviewRating.HARD: 3,
    VocabularyReviewRating.GOOD: 7,
    VocabularyReviewRating.EASY: 14,
}


def first_review_on(created_at: datetime, zone: tzinfo) -> date:
    return timezone.localdate(created_at, zone) + timedelta(days=1)


def next_review_on(reviewed_on: date, rating: str) -> date:
    """An overdue word gets its full interval from the day it was reviewed."""
    return reviewed_on + timedelta(days=INTERVAL_DAYS[VocabularyReviewRating(rating)])


def midnight_utc(day: date, zone: tzinfo) -> datetime:
    # Resolve each local midnight separately because the UTC offset can change.
    return datetime.combine(day, time.min, tzinfo=zone).astimezone(datetime_timezone.utc)
