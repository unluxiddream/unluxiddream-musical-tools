import { useEffect } from 'react'
import { Navigate, Outlet, useLocation, useParams } from 'react-router-dom'
import { detectLang, isLang, LangContext, LANG_META, langPath, type Lang } from '../../i18n'
import { getSettings } from '../../lib/settings'

function preferredLang(): Lang {
  const saved = getSettings().lang
  if (saved) return saved
  const browser = typeof navigator !== 'undefined' ? (navigator.languages?.[0] ?? navigator.language) : undefined
  return detectLang(browser)
}

export function LangRedirect() {
  const { pathname, search, hash } = useLocation()
  return <Navigate to={langPath(preferredLang(), pathname) + search + hash} replace />
}

export function LangRoot() {
  const { lang } = useParams()

  useEffect(() => {
    if (isLang(lang)) document.documentElement.lang = LANG_META[lang].htmlLang
  }, [lang])

  if (!isLang(lang)) return <LangRedirect />
  return (
    <LangContext.Provider value={lang}>
      <Outlet />
    </LangContext.Provider>
  )
}
