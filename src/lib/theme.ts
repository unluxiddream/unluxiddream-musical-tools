import { getSettings, subscribeSettings, type Theme } from './settings'

function apply(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme)
}

/** 설정의 테마를 html[data-theme]에 반영하고, 이후 변경도 따라가게 한다 */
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
