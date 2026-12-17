import { ArrowRight, BookOpen, ChartNoAxesColumnIncreasing, Clock3, Target } from 'lucide-react'
import { Link } from 'react-router'

import hero from '../../assets/illustrations/home-study.webp'
import logo from '../../assets/layout/logo.svg'
import { useAuth } from '../auth/useAuth'
import '../../shared/ui/tracker-ui.css'
import './home.css'

const features = [
  { title: 'Từ vựng', description: 'Lưu từ mới, ví dụ và mức độ ghi nhớ của bạn.', to: '/vocabulary', icon: BookOpen, tone: 'blue' },
  { title: 'Mục tiêu hằng ngày', description: 'Đặt số phút bạn muốn dành cho tiếng Anh mỗi ngày.', to: '/goals', icon: Target, tone: 'purple' },
  { title: 'Phiên học', description: 'Ghi lại thời lượng và kỹ năng bạn đã luyện tập.', to: '/study-sessions', icon: Clock3, tone: 'green' },
  { title: 'Bảng điều khiển', description: 'Xem tiến độ hôm nay và tổng thời gian học trong tuần.', to: '/dashboard', icon: ChartNoAxesColumnIncreasing, tone: 'orange' },
]

export default function HomePage() {
  const { status } = useAuth()
  const signedIn = status === 'authenticated'

  return (
    <div className="home-page">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero__copy tracker-enter">
          <h1 id="home-title">Học tiếng Anh, <span>thấy mình tiến bộ mỗi ngày.</span></h1>
          <p>Đặt mục tiêu vừa sức, lưu từ mới và theo dõi thời gian bạn đã dành để luyện tập.</p>
          <div className="home-hero__actions">
            <Link className="tracker-button tracker-button--surface" to={signedIn ? '/dashboard' : '/register'}>
              {signedIn ? 'Mở bảng điều khiển' : 'Bắt đầu học'} <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link className="tracker-button home-hero__secondary" to={signedIn ? '/study-sessions' : '/login'}>
              {signedIn ? 'Ghi buổi học' : 'Đăng nhập'}
            </Link>
          </div>
        </div>
        <img className="home-hero__art" src={hero} alt="" width={1000} height={750} fetchPriority="high" />
      </section>

      <section aria-labelledby="home-features-title">
        <h2 id="home-features-title">Công cụ theo dõi việc học</h2>
        <div className="home-features">
          {features.map(({ title, description, to, icon: Icon, tone }) => (
            <Link key={to} className="home-card tracker-enter" to={to} data-tone={tone}>
              <span className="tracker-icon" aria-hidden="true"><Icon size={22} /></span>
              <h3>{title}</h3>
              <p>{description}</p>
              <ArrowRight className="home-card__arrow" size={17} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="home-steps" aria-labelledby="home-steps-title">
        <h2 id="home-steps-title">Cách hoạt động</h2>
        <ol>
          <li><strong>Đặt mục tiêu</strong><p>Chọn số phút học phù hợp với lịch của bạn.</p></li>
          <li><strong>Học và ghi lại</strong><p>Lưu từ mới và ghi một phiên sau khi luyện tập.</p></li>
          <li><strong>Xem tiến độ</strong><p>Đối chiếu thời gian đã học với mục tiêu hôm nay.</p></li>
        </ol>
      </section>

      <footer className="home-footer">
        <img src={logo} width={30} height={30} alt="" />
        <span>Learning English Tracker</span>
      </footer>
    </div>
  )
}
