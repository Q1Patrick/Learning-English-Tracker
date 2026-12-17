from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from rest_framework import serializers, status
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.authentication import JWTAuthentication

from apps.accounts.session_auth import PassiveAppSessionAuthentication

from .models import AIFeedback
from .serializers import (
    AIFeedbackCreateSerializer,
    AIFeedbackHistorySerializer,
    AIFeedbackSerializer,
)
from .services import submit_feedback
from .throttles import AIFeedbackThrottle


@method_decorator(never_cache, name="dispatch")
class AIFeedbackCreateView(APIView):
    # Finishing a slow provider call must not refresh a cookie from an older session.
    authentication_classes = [JWTAuthentication, PassiveAppSessionAuthentication]
    permission_classes = [IsAuthenticated]
    throttle_classes = [AIFeedbackThrottle]

    def post(self, request):
        serializer = AIFeedbackCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        key = request.headers.get("Idempotency-Key")
        if key is not None:
            key = serializers.UUIDField().run_validation(key)
        feedback, created = submit_feedback(
            user=request.user,
            text=serializer.validated_data["text"],
            idempotency_key=key,
        )
        return Response(
            {"success": True, "data": AIFeedbackSerializer(feedback).data},
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


@method_decorator(never_cache, name="dispatch")
class AIFeedbackHistoryView(ListAPIView):
    serializer_class = AIFeedbackHistorySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return AIFeedback.objects.filter(user=self.request.user).order_by("-created_at", "-id")


@method_decorator(never_cache, name="dispatch")
class AIFeedbackDetailView(RetrieveAPIView):
    serializer_class = AIFeedbackSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return AIFeedback.objects.filter(user=self.request.user)
