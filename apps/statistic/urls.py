from django.urls import path

from .views import DashboardStatisticsView, VocabularyStatisticsView

app_name = "statistic"


urlpatterns = [
    path("vocabulary/", VocabularyStatisticsView.as_view(), name="vocabulary"),
    path(
        "dashboard/",
        DashboardStatisticsView.as_view(),
        name="dashboard",
    ),
]
