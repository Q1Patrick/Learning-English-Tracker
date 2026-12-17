import { matchPath } from 'react-router'
import { protectedPaths } from '../features/auth/protected-routes'

const applicationName = 'Learning English Tracker'

// Giữ tên trang cùng nhãn h1 hiện có; không phụ thuộc dữ liệu API hoặc tên tài khoản.
const pageTitles: ReadonlyMap<string, string> = new Map([
  ['/', applicationName],
  ['/login', 'Đăng nhập'],
  ['/register', 'Đăng ký'],
  ['/dashboard', 'Bảng điều khiển'],
  [protectedPaths.statistics, 'Thống kê'],
  ['/vocabulary', 'Từ vựng'],
  [protectedPaths.review, 'Ôn tập từ vựng'],
  ['/study-sessions', 'Buổi học'],
  ['/goals', 'Mục tiêu hằng ngày'],
  ['/profile', 'Hồ sơ và cài đặt'],
  [protectedPaths.quiz, 'Quiz'],
  [protectedPaths.quizHistory, 'Lịch sử làm bài'],
  [protectedPaths.aiFeedback, 'AI Writing Feedback'],
  [protectedPaths.aiFeedbackHistory, 'Lịch sử phản hồi AI'],
])

const detailTitles = [
  [protectedPaths.quizResult, 'Kết quả Quiz'],
  [protectedPaths.quizDetail, 'Làm bài Quiz'],
  [protectedPaths.aiFeedbackDetail, 'Chi tiết phản hồi AI'],
] as const

export function getPageTitle(pathname: string): string {
  // Router không phân biệt hoa/thường và chấp nhận dấu / cuối; title phải khớp trang.
  const normalizedPath = pathname.toLowerCase().replace(/\/+$/, '') || '/'
  const canonicalPath = normalizedPath === '/daily-goals' ? '/goals' : normalizedPath
  const title = pageTitles.get(canonicalPath)
    ?? detailTitles.find(([pattern]) => matchPath(pattern, canonicalPath))?.[1]
    ?? 'Không tìm thấy trang'

  return title === applicationName ? applicationName : `${title} | ${applicationName}`
}
