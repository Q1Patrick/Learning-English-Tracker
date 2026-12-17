from rest_framework import serializers

from .models import VocabularyReviewHistory, VocabularyReviewRating, VocabularyReviewSchedule


class DueVocabularySerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(source="vocabulary_id")
    word = serializers.CharField(source="vocabulary.word")
    meaning = serializers.CharField(source="vocabulary.meaning")
    translation = serializers.CharField(source="vocabulary.translation")
    part_of_speech = serializers.CharField(source="vocabulary.part_of_speech")
    example_sentence = serializers.CharField(source="vocabulary.example_sentence")
    notes = serializers.CharField(source="vocabulary.notes")
    schedule_version = serializers.IntegerField(source="version")

    class Meta:
        model = VocabularyReviewSchedule
        fields = (
            "id",
            "word",
            "meaning",
            "translation",
            "part_of_speech",
            "example_sentence",
            "notes",
            "next_review_on",
            "schedule_version",
        )


class ReviewSummarySerializer(serializers.Serializer):
    user_id = serializers.CharField()
    reminder_at = serializers.DateTimeField()
    notice_state = serializers.ChoiceField(choices=("unread", "shown", "read"))
    date = serializers.DateField()
    timezone = serializers.CharField()
    server_now = serializers.DateTimeField()
    next_local_midnight_at = serializers.DateTimeField()
    due_today = serializers.IntegerField()
    overdue = serializers.IntegerField()
    due_total = serializers.IntegerField()
    yesterday_due_today = serializers.IntegerField()
    reviewed_today = serializers.IntegerField()


class ReviewReminderSerializer(serializers.Serializer):
    user_id = serializers.CharField(max_length=64)
    date = serializers.DateField()
    evening = serializers.BooleanField()
    action = serializers.ChoiceField(choices=("claim", "read"))


class ReviewSubmissionSerializer(serializers.Serializer):
    rating = serializers.ChoiceField(choices=VocabularyReviewRating.choices)
    schedule_version = serializers.IntegerField(min_value=0, max_value=2_147_483_646)


class ReviewResultSerializer(serializers.ModelSerializer):
    vocabulary_id = serializers.UUIDField()
    schedule_version = serializers.SerializerMethodField()

    class Meta:
        model = VocabularyReviewHistory
        fields = (
            "id",
            "vocabulary_id",
            "rating",
            "reviewed_at",
            "next_review_on",
            "schedule_version",
        )

    def get_schedule_version(self, obj):
        return obj.schedule_version + 1


class ReviewHistorySerializer(ReviewResultSerializer):
    word = serializers.CharField(source="vocabulary.word")

    class Meta(ReviewResultSerializer.Meta):
        fields = ReviewResultSerializer.Meta.fields + ("word",)
