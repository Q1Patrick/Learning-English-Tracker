import { Link, NavLink } from 'react-router'

import logo from '../../assets/layout/logo.svg'
import { useAuth } from '../../features/auth/useAuth'

export default function PublicHeader() {
  const { status } = useAuth()
  return (
    <header className="public-header">
      <Link className="public-header__brand" to="/">
        <img src={logo} width={48} height={48} alt="" />
        <span>Learning English Tracker</span>
      </Link>
      <nav className="public-header__nav" aria-label="Điều hướng công khai">
        <NavLink to="/" end>Trang chủ</NavLink>
        {status === 'authenticated' ? <NavLink to="/dashboard">Bảng điều khiển</NavLink> : (
          <>
            <NavLink to="/login">Đăng nhập</NavLink>
            <NavLink to="/register">Đăng ký</NavLink>
          </>
        )}
      </nav>
    </header>
  )
}
