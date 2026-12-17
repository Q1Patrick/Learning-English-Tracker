from uuid import UUID

from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.authentication import JWTAuthentication

from apps.accounts.session_auth import PassiveAppSessionAuthentication
from common.exceptions import APIError

from .models import VocabularyReviewHistory
from .review_serializers import (
    DueVocabularySerializer,
    ReviewHistorySerializer,
    ReviewReminderSerializer,
    ReviewResultSerializer,
    ReviewSubmissionSerializer,
    ReviewSummarySerializer,
)
from .review_services import acknowledge_reminder, due_schedules, review_summary, submit_review


@method_decorator(never_cache, name="dispatch")
class DueVocabularyView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = DueVocabularySerializer

    def get_queryset(self):
        return (
            due_schedules(self.request.user)
            .select_related("vocabulary")
            .order_by("next_review_on", "vocabulary_id")
        )


@method_decorator(never_cache, name="dispatch")
class ReviewSummaryView(APIView):
    # Background reminders must not extend the session's idle timeout.
    authentication_classes = [JWTAuthentication, PassiveAppSessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        data = ReviewSummarySerializer(review_summary(request.user)).data
        return Response({"success": True, "data": data})


@method_decorator(never_cache, name="dispatch")
class ReviewReminderView(APIView):
    authentication_classes = [JWTAuthentication, PassiveAppSessionAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        notice = ReviewReminderSerializer(data=request.data)
        notice.is_valid(raise_exception=True)
        data = acknowledge_reminder(request.user, **notice.validated_data)
        return Response({"success": True, "data": data})


@method_decorator(never_cache, name="dispatch")
class ReviewSubmitView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        submission = ReviewSubmissionSerializer(data=request.data)
        submission.is_valid(raise_exception=True)
        try:
            key = UUID(request.headers.get("Idempotency-Key", ""))
        except ValueError as exc:
            raise APIError("Idempotency-Key must be a UUID.", "invalid_idempotency_key") from exc
        review, created = submit_review(
            user=request.user,
            vocabulary_id=pk,
            rating=submission.validated_data["rating"],
            version=submission.validated_data["schedule_version"],
            key=key,
        )
        return Response(
            {"success": True, "data": ReviewResultSerializer(review).data},
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


@method_decorator(never_cache, name="dispatch")
class ReviewHistoryView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = ReviewHistorySerializer

    def get_queryset(self):
        return VocabularyReviewHistory.objects.filter(
            vocabulary__user=self.request.user
        ).select_related("vocabulary")
