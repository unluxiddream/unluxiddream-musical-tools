import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useLangPath, useStrings } from '../../i18n'
import { Button } from '../ui/Button'
import { LangMenu } from './LangMenu'
import { MenuPanel } from './MenuPanel'
import { ThemeToggle } from './ThemeToggle'
import { VolumeControl } from './VolumeControl'
import { Wordmark } from './Wordmark'
import s from './Header.module.css'

const MENU_ID = 'site-menu'

/**
 * 상단바: 로고 · 훈련/도구 탭 · (오른쪽) 볼륨 · 테마 · 언어 · ☰
 * ☰ 메뉴에는 모든 설정과 소개, 개발자 링크가 들어 있다 (별도 설정 페이지 없음).
 * 좁은 화면에서는 상단바의 빠른 조작이 차례로 숨는다 (메뉴 안에서 같은 조작 가능).
 *   <720px : 마스터 볼륨 숨김
 *   <560px : 테마 버튼, 언어 드롭다운 숨김 (메뉴 안에 언어 선택이 나타남)
 */
export function Header() {
  const strings = useStrings()
  const lp = useLangPath()
  const { pathname } = useLocation()
  // 메뉴는 연 경로에서만 열려 있다 → 다른 페이지로 이동하면 자동으로 닫힌다
  const [menuPath, setMenuPath] = useState<string | null>(null)
  const menuOpen = menuPath === pathname
  const wrapRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const closeMenu = () => setMenuPath(null)

  // Esc로 닫고 ☰ 버튼으로 포커스, 메뉴 바깥을 누르면 닫기
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        setMenuPath(null)
        buttonRef.current?.focus({ preventScroll: true })
      }
    }
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setMenuPath(null)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [menuOpen])

  const tabClass = ({ isActive }: { isActive: boolean }) => `${s.tab} ${isActive ? s.active : ''}`

  return (
    <header className={s.header}>
      <a href="#main" className={s.skip}>
        {strings.common.skipToContent}
      </a>
      <div className={`container ${s.bar}`}>
        <Link to={lp()} className={s.logo} aria-label={strings.nav.home}>
          {/* 로고 이미지가 준비되면 public/brand/에 넣고 여기를 <img>로 교체 */}
          <Wordmark className={s.wordmark} />
        </Link>

        <nav className={s.tabs} aria-label={strings.nav.mainNav}>
          <NavLink to={lp('/train')} className={tabClass}>
            {strings.nav.train}
          </NavLink>
          <NavLink to={lp('/tools')} className={tabClass}>
            {strings.nav.tools}
          </NavLink>
        </nav>

        <div className={s.right}>
          <div className={s.volume}>
            <VolumeControl />
          </div>
          <span className={s.theme}>
            <ThemeToggle />
          </span>
          <span className={s.lang}>
            <LangMenu />
          </span>
          <div ref={wrapRef} className={s.menuWrap}>
            <Button
              ref={buttonRef}
              variant="ctrl"
              iconOnly
              icon={menuOpen ? 'close' : 'menu'}
              aria-expanded={menuOpen}
              aria-controls={MENU_ID}
              onClick={() => setMenuPath(menuOpen ? null : pathname)}
            >
              {strings.nav.menu}
            </Button>
            {menuOpen && <MenuPanel id={MENU_ID} onClose={closeMenu} />}
          </div>
        </div>
      </div>
    </header>
  )
}
