import {
  BookOpen,
  ChartNoAxesCombined,
  ClipboardList,
  Clock3,
  House,
  Layers,
  LayoutDashboard,
  Sparkles,
  Target,
  UserRound,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { protectedPaths } from '../../features/auth/protected-routes'

export interface AppNavigationItem {
  id: string
  label: string
  icon: LucideIcon
  to?: string
  disabled?: boolean
  end?: boolean
  keywords?: string
}

// Dùng chung cho Sidebar và tìm trang: chỉ khai báo URL đã có trong AppRouter.
// Các mục chưa có trang giữ dạng không tương tác, không dùng link giả "#".
export const navigationItems: readonly AppNavigationItem[] = [
  // Home khớp chính xác; các trang app nhận cả dấu / cuối và route con về sau.
  { id: 'home', label: 'Trang chủ', icon: House, to: '/', end: true, keywords: 'home' },
  {
    id: 'dashboard',
    label: 'Bảng điều khiển',
    icon: LayoutDashboard,
    to: '/dashboard',
    end: false,
    keywords: 'dashboard tổng quan',
  },
  {
    id: 'vocabulary',
    label: 'Từ vựng',
    icon: BookOpen,
    to: '/vocabulary',
    end: true,
    keywords: 'vocabulary',
  },
  { id: 'review', label: 'Flashcard', icon: Layers, to: protectedPaths.review, keywords: 'ôn tập thẻ ghi nhớ active recall review' },
  {
    id: 'goals',
    label: 'Mục tiêu hằng ngày',
    icon: Target,
    to: '/goals',
    end: false,
    keywords: 'daily goals',
  },
  {
    id: 'study-sessions',
    label: 'Phiên học',
    icon: Clock3,
    to: '/study-sessions',
    end: false,
    keywords: 'study sessions buổi học',
  },
  { id: 'quiz', label: 'Quiz', icon: ClipboardList, to: '/quiz', end: false, keywords: 'bài luyện tập lịch sử làm bài' },
  { id: 'ai-feedback', label: 'AI Feedback', icon: Sparkles, to: '/ai-feedback', end: false, keywords: 'writing luyện viết phản hồi' },
  { id: 'statistics', label: 'Thống kê', icon: ChartNoAxesCombined, to: protectedPaths.statistics, keywords: 'statistics tiến độ điểm số biểu đồ' },
]

// Profile và Settings dùng cùng một route; tránh hai mục cùng active.
export const accountNavigationItems: readonly AppNavigationItem[] = [
  {
    id: 'profile',
    label: 'Hồ sơ & Cài đặt',
    icon: UserRound,
    to: '/profile',
    end: false,
    keywords: 'profile settings hồ sơ cài đặt tài khoản',
  },
]

export const implementedNavigationItems = [...navigationItems, ...accountNavigationItems].filter(
  (item): item is AppNavigationItem & { to: string } => Boolean(item.to) && !item.disabled,
)
