import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import s from './SegmentedControl.module.css'

interface Option<T extends string | number> {
  value: T
  label: ReactNode
  ariaLabel?: string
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

export function SegmentedControl<T extends string | number>({
  label,
  options,
  value,
  onChange,
  disabled,
  disabledHint,
}: Props<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])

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
