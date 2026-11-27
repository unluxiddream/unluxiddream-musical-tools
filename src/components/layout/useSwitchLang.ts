import { useLocation, useNavigate } from 'react-router-dom'
import { switchLangPath, type Lang } from '../../i18n'
import { updateSettings } from '../../lib/settings'

/** 같은 페이지의 다른 언어 주소로 이동하고, 고른 언어를 기억한다 */
export function useSwitchLang(): (lang: Lang) => void {
  const navigate = useNavigate()
  const { pathname, search, hash } = useLocation()
  return (lang: Lang) => {
    updateSettings({ lang })
    navigate(switchLangPath(pathname, lang) + search + hash)
  }
}
