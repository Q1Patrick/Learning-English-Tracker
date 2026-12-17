from django.urls import path

from .review_views import (
    DueVocabularyView,
    ReviewHistoryView,
    ReviewReminderView,
    ReviewSubmitView,
    ReviewSummaryView,
)
from .views import (
    VocabularyDetailView,
    VocabularyListCreateView,
)

app_name = "vocabulary"


urlpatterns = [
    path(
        "",
        VocabularyListCreateView.as_view(),
        name="list-create",
    ),
    path("review/due/", DueVocabularyView.as_view(), name="review-due"),
    path("review/summary/", ReviewSummaryView.as_view(), name="review-summary"),
    path("review/reminder/", ReviewReminderView.as_view(), name="review-reminder"),
    path("review/history/", ReviewHistoryView.as_view(), name="review-history"),
    path("<uuid:pk>/review/", ReviewSubmitView.as_view(), name="review-submit"),
    path(
        "<uuid:pk>/",
        VocabularyDetailView.as_view(),
        name="detail",
    ),
]
