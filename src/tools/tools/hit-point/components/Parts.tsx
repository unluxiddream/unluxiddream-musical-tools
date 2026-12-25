import { useId, useState, type ReactNode } from 'react'
import s from '../HitPointTool.module.css'

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  const hid = useId()
  return (
    <section className={s.section} aria-labelledby={hid}>
      <div className={s.sectionHead}>
        <h2 id={hid} className={s.sectionTitle}>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className={s.check}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  )
}

const parseNum = (text: string): number | null => {
  const t = text.trim().replace(',', '.').replace('−', '-')
  if (!/^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(t)) return null
  const v = Number(t)
  return Number.isFinite(v) ? v : null
}

/** 숫자 입력. 입력을 마치면(포커스 이동, Enter) 범위에 맞춰 반영하고, Escape는 되돌린다 */
export function NumberField({
  value,
  onCommit,
  min,
  max,
  format,
  label,
  className,
}: {
  value: number | null
  onCommit: (v: number) => void
  min: number
  max: number
  format: (v: number) => string
  label: string
  className?: string
}) {
  const shown = value === null ? '' : format(value)
  const [text, setText] = useState(shown)
  const [seen, setSeen] = useState(shown)
  if (seen !== shown) {
    setSeen(shown)
    setText(shown)
  }
  const commit = () => {
    const v = parseNum(text)
    if (v === null) {
      setText(shown)
      return
    }
    const c = Math.min(max, Math.max(min, v))
    onCommit(c)
    setText(format(c))
  }
  return (
    <input
      className={`${s.text} ${className ?? ''}`}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      spellCheck={false}
      aria-label={label}
      value={text}
      maxLength={12}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          commit()
        } else if (e.key === 'Escape') {
          e.preventDefault()
          setText(shown)
        }
      }}
    />
  )
}
