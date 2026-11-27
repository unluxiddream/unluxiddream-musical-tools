import { useEffect } from 'react'
import { Navigate, Outlet, useLocation, useParams } from 'react-router-dom'
import { detectLang, isLang, LangContext, LANG_META, langPath, type Lang } from '../../i18n'
import { getSettings } from '../../lib/settings'

/** 첫 방문 언어: 사용자가 고른 언어 > 브라우저 언어(한/중/일, 그 외 영어) */
function preferredLang(): Lang {
  const saved = getSettings().lang
  if (saved) return saved
  const browser = typeof navigator !== 'undefined' ? (navigator.languages?.[0] ?? navigator.language) : undefined
  return detectLang(browser)
}

/** 언어 접두사가 없는 주소(/, /train/frequency 등)를 알맞은 언어 주소로 옮긴다 */
export function LangRedirect() {
  const { pathname, search, hash } = useLocation()
  return <Navigate to={langPath(preferredLang(), pathname) + search + hash} replace />
}

/**
 * /:lang 아래의 모든 페이지를 감싼다.
 * 주소의 언어를 읽어 문구 사전(LangContext)과 <html lang>을 맞춘다.
 */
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
