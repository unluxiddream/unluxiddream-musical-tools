import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Icon, type IconName } from '../../../../components/ui/Icon'
import s from '../MetronomeTool.module.css'

export interface ToolbarItem {
  id: string
  icon: IconName
  label: string
  /** 드롭다운 내용 (열려 있을 때만 그린다) */
  content: () => ReactNode
}

/**
 * 사각 아이콘 버튼 줄. 누르면 아래에 드롭다운이 열린다.
 * 한 번에 하나만 열리고, 같은 버튼을 다시 누르거나, 바깥(다른 버튼 포함)을 누르거나, Esc를 누르면 닫힌다.
 */
export function Toolbar({ label, items }: { label: string; items: readonly ToolbarItem[] }) {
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
    // 키보드로 드롭다운 밖으로 포커스가 나가도 닫는다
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
    <div className={s.toolbar} ref={rootRef} role="group" aria-label={label}>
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
