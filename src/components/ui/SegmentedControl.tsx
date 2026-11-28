import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import s from './SegmentedControl.module.css'

interface Option<T extends string | number> {
  value: T
  /** 글자 또는 아이콘(SVG). 아이콘이면 ariaLabel을 함께 준다 */
  label: ReactNode
  ariaLabel?: string
  /** 이 선택지만 비활성화 (title로 이유를 보여 준다) */
  disabled?: boolean
  title?: string
}

interface Props<T extends string | number> {
  label: string
  options: readonly Option<T>[]
  value: T
  onChange: (v: T) => void
  disabled?: boolean
  disabledHint?: string
}

/** 라디오 그룹 방식의 세그먼트 버튼. 화살표 키로 이동한다. */
export function SegmentedControl<T extends string | number>({
  label,
  options,
  value,
  onChange,
  disabled,
  disabledHint,
}: Props<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  // 화살표 이동은 비활성 선택지를 건너뛴다
  const step = (from: number, dir: 1 | -1) => {
    for (let k = 1; k <= options.length; k++) {
      const j = (from + dir * k + options.length * k) % options.length
      if (!options[j].disabled) return j
    }
    return -1
  }
  const onKey = (e: KeyboardEvent, i: number) => {
    let next = -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = step(i, 1)
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = step(i, -1)
    if (e.key === 'Home') next = step(options.length - 1, 1)
    if (e.key === 'End') next = step(0, -1)
    if (next >= 0 && next !== i) {
      e.preventDefault()
      onChange(options[next].value)
      refs.current[next]?.focus()
    }
  }

  return (
    <div className={s.wrap}>
      <div
        role="radiogroup"
        aria-label={label}
        aria-disabled={disabled || undefined}
        className={s.group}
        title={disabled ? disabledHint : undefined}
      >
        {options.map((o, i) => {
          const checked = o.value === value
          return (
            <button
              key={String(o.value)}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={o.ariaLabel}
              title={o.title}
              tabIndex={checked ? 0 : -1}
              disabled={disabled || o.disabled}
              className={s.item}
              onClick={() => onChange(o.value)}
              onKeyDown={(e) => onKey(e, i)}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
