import { useLocation, useNavigate } from 'react-router-dom'
import { switchLangPath, type Lang } from '../../i18n'
import { updateSettings } from '../../lib/settings'

export function useSwitchLang(): (lang: Lang) => void {
  const navigate = useNavigate()
  const { pathname, search, hash } = useLocation()
  return (lang: Lang) => {
    updateSettings({ lang })
    navigate(switchLangPath(pathname, lang) + search + hash)
  }
}
