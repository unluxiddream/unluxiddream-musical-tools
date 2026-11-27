import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Footer } from './Footer'
import { Header } from './Header'
import { SafetyModal } from './SafetyModal'

export function Layout() {
  const { pathname } = useLocation()

  // 페이지가 바뀌면 맨 위로
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <Header />
      <main id="main" tabIndex={-1} style={{ flex: 1, minWidth: 0 }}>
        <Outlet />
      </main>
      <Footer />
      <SafetyModal />
    </div>
  )
}
