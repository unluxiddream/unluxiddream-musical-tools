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

export function Header() {
  const strings = useStrings()
  const lp = useLangPath()
  const { pathname } = useLocation()
  const [menuPath, setMenuPath] = useState<string | null>(null)
  const menuOpen = menuPath === pathname
  const wrapRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const closeMenu = () => setMenuPath(null)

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
