import { getSettings, subscribeSettings, type Theme } from './settings'

function apply(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme)
}

export function initTheme(): void {
  let current = getSettings().theme
  apply(current)
  subscribeSettings(() => {
    const next = getSettings().theme
    if (next !== current) {
      current = next
      apply(next)
    }
  })
}
