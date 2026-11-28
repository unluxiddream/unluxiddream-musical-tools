import { useRef, useState } from 'react'
import { Button } from '../../../../components/ui/Button'
import { fmt, useStrings } from '../../../../i18n'
import { formatTempo, parseTempoInput, tempoTerm, TEMPO_MAX, TEMPO_MIN, type NoteValue } from '../logic/tempo'
import s from '../MetronomeTool.module.css'
import { NoteGlyph } from './NoteGlyph'

interface Props {
  /** 화면 템포 숫자 */
  shown: number
  ref_: NoteValue
  onTempo: (display: number) => void
  onInvalid: () => void
}

/** 큰 템포 숫자 (누르면 키보드로 직접 입력), 기준 음표, 템포 용어, −1 / +1 */
export function TempoControl({ shown, ref_, onTempo, onInvalid }: Props) {
  const strings = useStrings()
  const t = strings.metronome.tempo
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const numberRef = useRef<HTMLButtonElement>(null)
  const term = tempoTerm(shown)
  const noteName = strings.metronome.notes[ref_]

  const open = () => {
    setText(formatTempo(shown))
    setEditing(true)
    requestAnimationFrame(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    })
  }
  const close = (commit: boolean) => {
    if (!editing) return
    setEditing(false)
    if (commit) {
      const v = parseTempoInput(text)
      if (v === null) onInvalid()
      else onTempo(v)
    }
    requestAnimationFrame(() => numberRef.current?.focus())
  }

  return (
    <div className={s.tempo}>
      <Button iconOnly icon="minus" className={s.stepBtn} onClick={() => onTempo(shown - 1)}>
        {t.minus}
      </Button>
      <div className={s.tempoCenter}>
        <div className={s.tempoValue}>
          <NoteGlyph value={ref_} label={noteName} className={s.tempoNote} />
          <span className={s.tempoEq} aria-hidden="true">
            =
          </span>
          {editing ? (
            <input
              ref={inputRef}
              className={s.tempoInput}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              aria-label={fmt(t.input, { min: TEMPO_MIN, max: TEMPO_MAX })}
              value={text}
              maxLength={6}
              onChange={(e) => setText(e.target.value)}
              onBlur={() => close(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  close(true)
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  close(false)
                }
              }}
            />
          ) : (
            <button
              ref={numberRef}
              type="button"
              className={s.tempoNumber}
              onClick={open}
              aria-label={`${t.edit}: ${noteName} = ${formatTempo(shown)}`}
            >
              {formatTempo(shown)}
            </button>
          )}
        </div>
        <p className={s.term} aria-live="polite">
          {term ?? ' '}
        </p>
      </div>
      <Button iconOnly icon="plus" className={s.stepBtn} onClick={() => onTempo(shown + 1)}>
        {t.plus}
      </Button>
    </div>
  )
}
