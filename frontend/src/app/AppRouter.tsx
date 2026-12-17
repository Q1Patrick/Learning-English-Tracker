import { Navigate, Route, Routes, useLocation } from 'react-router'

import FeedbackDetailPage from '../features/ai-feedback/FeedbackDetailPage'
import FeedbackHistoryPage from '../features/ai-feedback/FeedbackHistoryPage'
import WritingFeedbackPage from '../features/ai-feedback/WritingFeedbackPage'
import LoginPage from '../features/auth/LoginPage'
import ProtectedRoute from '../features/auth/ProtectedRoute'
import RegisterPage from '../features/auth/RegisterPage'
import { protectedPaths } from '../features/auth/protected-routes'
import DashboardPage from '../features/dashboard/DashboardPage'
import DailyGoalsPage from '../features/goals/DailyGoalsPage'
import HomePage from '../features/home/HomePage'
import NotFoundPage from '../features/not-found/NotFoundPage'
import ProfileSettingsPage from '../features/profile/ProfileSettingsPage'
import QuizDetailPage from '../features/quiz/QuizDetailPage'
import { QuizHistoryPage, QuizListPage } from '../features/quiz/QuizLists'
import QuizResultPage from '../features/quiz/QuizResultPage'
import StatisticsPage from '../features/statistics/StatisticsPage'
import StudySessionsPage from '../features/study-sessions/StudySessionsPage'
import VocabularyPage from '../features/vocabulary/VocabularyPage'
import VocabularyReviewPage from '../features/vocabulary-review/VocabularyReviewPage'
import AuthLayout from './layouts/AuthLayout'
import MainLayout from './layouts/MainLayout'
import PublicLayout from './layouts/PublicLayout'

function DailyGoalsAlias() {
  const { search, hash } = useLocation()

  // Giữ bộ lọc/anchor và thay history để Back không lặp lại URL alias.
  return <Navigate to={{ pathname: protectedPaths.goals, search, hash }} replace />
}

// Layout không có path: URL hiện có được giữ nguyên; Outlet nhận trang con tương ứng.
export default function AppRouter() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
      </Route>
      <Route element={<AuthLayout variant="login" />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>
      <Route element={<AuthLayout variant="register" />}>
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route path="/daily-goals" element={<DailyGoalsAlias />} />

      {/* Kiểm tra phiên trước khi mount cả MainLayout và nội dung trang học. */}
      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path={protectedPaths.dashboard} element={<DashboardPage />} />
          <Route path={protectedPaths.statistics} element={<StatisticsPage />} />
          <Route path={protectedPaths.vocabulary} element={<VocabularyPage />} />
          <Route path={protectedPaths.review} element={<VocabularyReviewPage />} />
          <Route path={protectedPaths.studySessions} element={<StudySessionsPage />} />
          <Route path={protectedPaths.goals} element={<DailyGoalsPage />} />
          <Route path={protectedPaths.profile} element={<ProfileSettingsPage />} />
          <Route path={protectedPaths.quiz} element={<QuizListPage />} />
          <Route path={protectedPaths.quizDetail} element={<QuizDetailPage />} />
          <Route path={protectedPaths.quizHistory} element={<QuizHistoryPage />} />
          <Route path={protectedPaths.quizResult} element={<QuizResultPage />} />
          <Route path={protectedPaths.aiFeedback} element={<WritingFeedbackPage />} />
          <Route path={protectedPaths.aiFeedbackHistory} element={<FeedbackHistoryPage />} />
          <Route path={protectedPaths.aiFeedbackDetail} element={<FeedbackDetailPage />} />
        </Route>
      </Route>

      {/* Bắt URL không tồn tại trong React; HTTP fallback của hosting cấu hình riêng. */}
      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
