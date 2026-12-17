"""Queries and transactional writes for a user's vocabulary review."""

from datetime import datetime, time, timedelta
from datetime import timezone as datetime_timezone

from django.core.cache import cache
from django.db import transaction
from django.db.models import Count, Exists, F, Q
from django.utils import timezone
from rest_framework.exceptions import NotFound

from common.database import retry_sqlite_locked
from common.exceptions import APIError
from common.timezones import get_user_timezone

from .models import Vocabulary, VocabularyReviewHistory, VocabularyReviewSchedule
from .review_scheduling import midnight_utc, next_review_on


def due_schedules(user, *, today=None):
    if today is None:
        today = timezone.localdate(timezone=get_user_timezone(user))
    return VocabularyReviewSchedule.objects.filter(vocabulary__user=user, next_review_on__lte=today)


def review_clock(user):
    zone = get_user_timezone(user)
    now = timezone.now()
    today = timezone.localdate(now, zone)
    reminder = datetime.combine(today, time(21), tzinfo=zone).astimezone(datetime_timezone.utc)
    return zone, today, now, reminder


def _notice_key(user, today, evening):
    # Reading the daytime breakdown must not suppress tonight's reminder.
    return f"vocabulary:notice:{user.pk}:{today}:{int(evening)}"


def acknowledge_reminder(user, *, user_id, date, evening, action):
    _, today, now, reminder = review_clock(user)
    if user_id != str(user.pk) or date != today or evening != (now >= reminder):
        raise APIError("Refresh the review summary.", "review_notice_changed", status_code=409)
    if not due_schedules(user, today=today).exists():
        return {"show": False, "read": False}
    key = _notice_key(user, today, evening)
    # Only a transient flag. Never store words, counts or credentials in the cache.
    ttl = 48 * 60 * 60
    if action == "read":
        cache.set(key, "read", timeout=ttl)
        return {"show": False, "read": True}
    show = evening and cache.add(key, "shown", timeout=ttl)
    return {"show": show, "read": cache.get(key) == "read"}


@transaction.atomic
def review_summary(user):
    zone, today, now, reminder = review_clock(user)
    today_start = midnight_utc(today, zone)
    yesterday_start = midnight_utc(today - timedelta(days=1), zone)
    tomorrow_start = midnight_utc(today + timedelta(days=1), zone)
    counts = due_schedules(user, today=today).aggregate(
        due_today=Count("pk", filter=Q(next_review_on=today)),
        overdue=Count("pk", filter=Q(next_review_on__lt=today)),
        yesterday_due_today=Count(
            "pk",
            filter=Q(
                next_review_on=today,
                vocabulary__created_at__gte=yesterday_start,
                vocabulary__created_at__lt=today_start,
            ),
        ),
    )
    reviewed_today = VocabularyReviewHistory.objects.filter(
        vocabulary__user=user, reviewed_at__gte=today_start, reviewed_at__lt=tomorrow_start
    ).aggregate(total=Count("vocabulary_id", distinct=True))["total"]
    return {
        **counts,
        "user_id": str(user.pk),
        "reminder_at": reminder,
        "notice_state": cache.get(_notice_key(user, today, now >= reminder), "unread"),
        "due_total": counts["due_today"] + counts["overdue"],
        "reviewed_today": reviewed_today,
        "timezone": str(zone),
        "date": today,
        "server_now": now,
        "next_local_midnight_at": tomorrow_start,
    }


def _replay_or_raise(owned_word, prior_submission, version, rating):
    word = owned_word.select_related("review_schedule").first()
    if word is None:
        raise NotFound("Vocabulary not found.")

    existing = prior_submission.first()
    if existing is not None:
        if existing.schedule_version != version or existing.rating != rating:
            raise APIError(
                "This Idempotency-Key was used for a different review.",
                "idempotency_conflict",
                status_code=409,
            )
        return existing, False

    schedule = getattr(word, "review_schedule", None)
    if schedule is None:
        raise APIError(
            "This word has no review schedule.", "review_schedule_missing", status_code=409
        )
    if schedule.version != version:
        raise APIError(
            "The review schedule has changed.", "review_version_conflict", status_code=409
        )
    raise APIError("This word is not due for review yet.", "review_not_due", status_code=409)


def _submit_review_once(user, vocabulary_id, rating, version, key):
    now = timezone.now()
    today = timezone.localdate(now, get_user_timezone(user))
    next_date = next_review_on(today, rating)
    owned_word = Vocabulary.objects.filter(pk=vocabulary_id, user=user)
    prior_submission = VocabularyReviewHistory.objects.filter(
        vocabulary_id=vocabulary_id, vocabulary__user=user, idempotency_key=key
    )

    # Keep UPDATE as the first SQL statement in the transaction. Two SQLite readers
    # trying to upgrade their locks to writers can otherwise block each other.
    with transaction.atomic():
        updated = VocabularyReviewSchedule.objects.filter(
            ~Exists(prior_submission),
            vocabulary_id__in=owned_word.values("pk"),
            version=version,
            next_review_on__lte=today,
        ).update(next_review_on=next_date, version=F("version") + 1)
        if not updated:
            return _replay_or_raise(owned_word, prior_submission, version, rating)

        review = VocabularyReviewHistory.objects.create(
            vocabulary_id=vocabulary_id,
            reviewed_at=now,
            rating=rating,
            schedule_version=version,
            idempotency_key=key,
            next_review_on=next_date,
        )
        return review, True


def submit_review(*, user, vocabulary_id, rating, version, key):
    return retry_sqlite_locked(
        lambda: _submit_review_once(user, vocabulary_id, rating, version, key)
    )
