import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { fmt, LANG_META, LANGS, useLang, useStrings, type Lang } from '../../i18n'
import { useSwitchLang } from './useSwitchLang'
import s from './LangMenu.module.css'

/**
 * 언어 드롭다운 (unluxiddream.com의 언어 메뉴와 같은 형태).
 * 버튼에는 현재 언어 코드(KO/EN/JP/CN), 펼치면 코드 + 언어 이름 목록.
 * 키보드: ↑/↓ 이동, Home/End, Esc 닫기.
 */
export function LangMenu() {
  const strings = useStrings()
  const lang = useLang()
  const switchLang = useSwitchLang()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const listId = useId()

  // 바깥을 누르면 닫기
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  // 열리면 현재 언어 항목에 포커스
  useEffect(() => {
    if (open) itemRefs.current[LANGS.indexOf(lang)]?.focus({ preventScroll: true })
  }, [open, lang])

  const close = (refocus: boolean) => {
    setOpen(false)
    if (refocus) buttonRef.current?.focus({ preventScroll: true })
  }

  const onListKey = (e: KeyboardEvent) => {
    const i = itemRefs.current.findIndex((el) => el === document.activeElement)
    let next = -1
    if (e.key === 'ArrowDown') next = (i + 1) % LANGS.length
    if (e.key === 'ArrowUp') next = (i - 1 + LANGS.length) % LANGS.length
    if (e.key === 'Home') next = 0
    if (e.key === 'End') next = LANGS.length - 1
    if (next >= 0) {
      e.preventDefault()
      itemRefs.current[next]?.focus()
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      close(true)
    }
    if (e.key === 'Tab') setOpen(false)
  }

  const choose = (l: Lang) => {
    close(true)
    if (l !== lang) switchLang(l)
  }

  return (
    <div ref={rootRef} className={`${s.menu} ${open ? s.open : ''}`}>
      <button
        ref={buttonRef}
        type="button"
        className={s.button}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={fmt(strings.langMenu.button, { name: LANG_META[lang].name })}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault()
            setOpen(true)
          }
        }}
      >
        <span className={s.code}>{LANG_META[lang].code}</span>
        <svg className={s.caret} viewBox="0 0 9 6" aria-hidden="true">
          <path d="M0 0h9L4.5 6z" />
        </svg>
      </button>
      {open && (
        <ul id={listId} className={s.list} role="menu" aria-label={strings.langMenu.label} onKeyDown={onListKey}>
          {LANGS.map((l, i) => (
            <li key={l} role="none">
              <button
                ref={(el) => {
                  itemRefs.current[i] = el
                }}
                type="button"
                role="menuitemradio"
                aria-checked={l === lang}
                lang={LANG_META[l].htmlLang}
                className={s.item}
                onClick={() => choose(l)}
              >
                <span className={s.itemCode}>{LANG_META[l].code}</span>
                <span className={s.itemName}>{LANG_META[l].name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
