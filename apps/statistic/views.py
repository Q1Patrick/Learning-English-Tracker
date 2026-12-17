from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import DashboardStatisticsSerializer, VocabularyStatisticsSerializer
from .services import build_dashboard_statistics, build_vocabulary_statistics


@method_decorator(never_cache, name="dispatch")
class VocabularyStatisticsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        data = VocabularyStatisticsSerializer(build_vocabulary_statistics(request.user)).data
        return Response({"success": True, "data": data})


@method_decorator(never_cache, name="dispatch")
class DashboardStatisticsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        statistics = build_dashboard_statistics(request.user)

        serializer = DashboardStatisticsSerializer(statistics)

        return Response(
            {
                "success": True,
                "data": serializer.data,
            }
        )
