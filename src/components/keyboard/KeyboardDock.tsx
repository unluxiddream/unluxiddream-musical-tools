import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import s from './KeyboardDock.module.css'

/**
 * 화면 건반을 브라우저 아래에 고정한다. 결과를 보면서 바로 칠 수 있게.
 * 건반이 본문 끝을 가리지 않도록 건반 높이만큼 body 아래 여백을 주고,
 * 높이를 CSS 변수 --dock-h로 알려 준다 (따라 내려오는 영역의 최대 높이 계산용).
 * top은 건반 위 줄 왼쪽(범례, 안내), aside는 같은 줄 오른쪽 끝(MIDI 연결 등)에 놓는다.
 */
export function KeyboardDock({
  label,
  top,
  aside,
  children,
}: {
  label: string
  top?: ReactNode
  aside?: ReactNode
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const body = document.body
    const root = document.documentElement
    const prev = body.style.paddingBottom
    const apply = () => {
      const h = `${Math.ceil(el.getBoundingClientRect().height)}px`
      body.style.paddingBottom = h
      root.style.setProperty('--dock-h', h)
    }
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    apply()
    return () => {
      ro.disconnect()
      body.style.paddingBottom = prev
      root.style.removeProperty('--dock-h')
    }
  }, [])

  if (typeof document === 'undefined') return null
  return createPortal(
    <div ref={ref} className={s.dock} role="region" aria-label={label}>
      <div className={s.inner}>
        {(top || aside) && (
          <div className={s.top}>
            {top && <div className={s.topMain}>{top}</div>}
            {aside && <div className={s.aside}>{aside}</div>}
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  )
}
