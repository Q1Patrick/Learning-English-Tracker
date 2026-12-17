import uuid

from django.conf import settings
from django.db import models, router, transaction
from django.db.models.signals import post_save
from django.dispatch import receiver
from django.utils import timezone

from common.timezones import get_user_timezone

from .review_scheduling import VocabularyReviewRating, first_review_on


class Vocabulary(models.Model):
    class PartOfSpeech(models.TextChoices):
        NOUN = "noun", "Noun"
        VERB = "verb", "Verb"
        ADJECTIVE = "adjective", "Adjective"
        ADVERB = "adverb", "Adverb"
        PHRASE = "phrase", "Phrase"
        PHRASAL_VERB = "phrasal_verb", "Phrasal Verb"
        OTHER = "other", "Other"

    class MasteryLevel(models.TextChoices):
        NEW = "new", "New"
        LEARNING = "learning", "Learning"
        FAMILIAR = "familiar", "Familiar"
        MASTERED = "mastered", "Mastered"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="vocabulary_items",
    )

    word = models.CharField(
        max_length=150,
    )

    meaning = models.TextField()

    translation = models.CharField(
        max_length=255,
        blank=True,
    )

    part_of_speech = models.CharField(
        max_length=20,
        choices=PartOfSpeech.choices,
        default=PartOfSpeech.OTHER,
    )

    example_sentence = models.TextField(
        blank=True,
    )

    mastery_level = models.CharField(
        max_length=20,
        choices=MasteryLevel.choices,
        default=MasteryLevel.NEW,
    )

    notes = models.TextField(
        blank=True,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    class Meta:
        ordering = ["-created_at"]

        constraints = [
            models.UniqueConstraint(
                fields=["user", "word"],
                name="unique_vocabulary_word_per_user",
            ),
        ]

        indexes = [
            models.Index(
                fields=["user", "mastery_level"],
                name="vocab_user_mastery_idx",
            ),
        ]

    def __str__(self):
        return f"{self.user.email} - {self.word}"

    def save(self, *args, **kwargs):
        # The post_save handler runs inside this transaction, including on a retry.
        using = args[2] if len(args) > 2 else kwargs.get("using")
        database = using or router.db_for_write(type(self), instance=self)
        with transaction.atomic(using=database):
            return super().save(*args, **kwargs)


class VocabularyReviewSchedule(models.Model):
    vocabulary = models.OneToOneField(
        Vocabulary, on_delete=models.CASCADE, primary_key=True, related_name="review_schedule"
    )
    next_review_on = models.DateField()
    version = models.PositiveIntegerField(default=0)

    class Meta:
        indexes = [
            models.Index(fields=["next_review_on", "vocabulary"], name="vocab_review_due_idx"),
        ]

    @classmethod
    def for_new_word(cls, vocabulary):
        due = first_review_on(vocabulary.created_at, get_user_timezone(vocabulary.user))
        return cls(vocabulary=vocabulary, next_review_on=due)


@receiver(post_save, sender=Vocabulary)
def create_first_review_schedule(sender, instance, created, raw, using, **kwargs):
    # A rolled-back instance can have _state.adding=False even on the next INSERT.
    if created and not raw:
        VocabularyReviewSchedule.for_new_word(instance).save(force_insert=True, using=using)


class VocabularyReviewHistory(models.Model):
    vocabulary = models.ForeignKey(
        Vocabulary, on_delete=models.CASCADE, related_name="review_history"
    )
    reviewed_at = models.DateTimeField(default=timezone.now)
    rating = models.CharField(max_length=5, choices=VocabularyReviewRating.choices)
    schedule_version = models.PositiveIntegerField()
    idempotency_key = models.UUIDField(editable=False)
    next_review_on = models.DateField()

    class Meta:
        ordering = ["-reviewed_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["vocabulary", "schedule_version"], name="vocab_review_once_per_version"
            ),
            models.UniqueConstraint(
                fields=["vocabulary", "idempotency_key"], name="vocab_review_unique_key"
            ),
            models.CheckConstraint(
                condition=models.Q(rating__in=VocabularyReviewRating.values),
                name="vocab_review_valid_rating",
            ),
        ]
        indexes = [
            models.Index(
                fields=["vocabulary", "-reviewed_at", "-id"], name="vocab_review_history_idx"
            ),
        ]
