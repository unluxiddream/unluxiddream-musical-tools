import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import s from './IconMenu.module.css'

export interface IconMenuItem {
  id: string
  icon: IconName
  label: string
  content: () => ReactNode
}

export function IconMenu({ label, items, className }: { label: string; items: readonly IconMenuItem[]; className?: string }) {
  const [open, setOpen] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const baseId = useId()

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(null)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const current = open
      setOpen(null)
      btnRefs.current[current]?.focus()
    }
    const onFocus = (e: FocusEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(null)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    document.addEventListener('focusin', onFocus)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('focusin', onFocus)
    }
  }, [open])

  const current = items.find((i) => i.id === open)

  return (
    <div className={`${s.menu} ${className ?? ''}`} ref={rootRef} role="group" aria-label={label}>
      <div className={s.toolbarBtns}>
        {items.map((item) => (
          <button
            key={item.id}
            ref={(el) => {
              btnRefs.current[item.id] = el
            }}
            type="button"
            className={s.toolBtn}
            aria-label={item.label}
            title={item.label}
            aria-expanded={open === item.id}
            aria-controls={open === item.id ? `${baseId}-${item.id}` : undefined}
            onClick={() => setOpen((o) => (o === item.id ? null : item.id))}
          >
            <Icon name={item.icon} size={20} />
          </button>
        ))}
      </div>
      {current && (
        <div id={`${baseId}-${current.id}`} className={s.popover}>
          {current.content()}
        </div>
      )}
    </div>
  )
}
