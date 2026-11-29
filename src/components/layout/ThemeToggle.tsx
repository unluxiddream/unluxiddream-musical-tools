import { useStrings } from '../../i18n'
import { updateSettings, useSettings } from '../../lib/settings'
import s from './ThemeToggle.module.css'

export function ThemeToggle() {
  const strings = useStrings()
  const { theme } = useSettings()
  const dark = theme === 'dark'
  const label = dark ? strings.theme.toLight : strings.theme.toDark
  return (
    <button
      type="button"
      className={s.toggle}
      title={label}
      aria-label={label}
      onClick={() => updateSettings({ theme: dark ? 'light' : 'dark' })}
    >
      <svg viewBox="0 0 18 18" aria-hidden="true" focusable="false">
        <rect className={s.frame} x="1.5" y="1.5" width="15" height="15" />
        <polygon className={dark ? s.on : s.off} points="3,3 15,3 3,15" />
        <polygon className={dark ? s.off : s.on} points="15,3 15,15 3,15" />
      </svg>
    </button>
  )
}
