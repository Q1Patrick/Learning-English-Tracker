from datetime import timezone

from rest_framework import serializers

from common.timezones import get_user_timezone

from .models import StudySession


class LocalStudyTimeField(serializers.DateTimeField):
    default_error_messages = {
        "invalid_local_time": "Choose a valid, unambiguous time in the profile timezone.",
    }

    def enforce_timezone(self, value):
        zone = get_user_timezone(self.context["request"].user)
        candidates = set()
        try:
            for fold in (0, 1):
                instant = value.replace(tzinfo=zone, fold=fold).astimezone(timezone.utc)
                if instant.astimezone(zone).replace(tzinfo=None) == value:
                    candidates.add(instant)
        except OverflowError:
            self.fail("overflow")
        if len(candidates) != 1:
            self.fail("invalid_local_time")
        return candidates.pop()


class StudySessionSerializer(serializers.ModelSerializer):
    studied_at_local = LocalStudyTimeField(
        source="studied_at", input_formats=["%Y-%m-%dT%H:%M"], write_only=True, required=False
    )

    class Meta:
        model = StudySession
        fields = (
            "id",
            "activity_type",
            "duration_minutes",
            "score",
            "notes",
            "studied_at",
            "studied_at_local",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def validate(self, attrs):
        if "studied_at" in self.initial_data and "studied_at_local" in self.initial_data:
            raise serializers.ValidationError(
                {"studied_at_local": "Send only one study time field."}
            )
        return attrs

    def validate_duration_minutes(self, value):
        if value < 1:
            raise serializers.ValidationError("Duration must be at least 1 minute.")

        if value > 720:
            raise serializers.ValidationError("Duration cannot exceed 720 minutes.")

        return value

    def validate_score(self, value):
        if value is None:
            return value

        if value < 0 or value > 100:
            raise serializers.ValidationError("Score must be between 0 and 100.")

        return value
