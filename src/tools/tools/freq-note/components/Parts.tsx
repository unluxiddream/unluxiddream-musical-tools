import { useId, useState, type ReactNode } from 'react'
import { Icon } from '../../../../components/ui/Icon'
import { displayOctave, type OctaveNaming } from '../../../../music/pitch'
import { formatHz, midiToHz, MIDI_MAX, pcLabel } from '../logic/convert'
import s from '../FreqNoteTool.module.css'

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const hid = useId()
  return (
    <section className={s.section} aria-labelledby={hid}>
      <h2 id={hid} className={s.sectionTitle}>
        {title}
      </h2>
      {children}
    </section>
  )
}

/**
 * 다른 칸에서 계산된 값을 보여 주다가, 입력하는 동안에는 입력한 글자를 그대로 둔다.
 * onDraft는 입력을 해석해 바로 반영하고, 잘못된 입력이면 오류 문구를 돌려준다.
 * 오류는 입력을 마칠 때만 보여 준다.
 */
export function DraftField({
  label,
  value,
  onDraft,
  placeholder,
  inputMode = 'text',
  className,
  suffix,
  emptyAs,
}: {
  label: string
  value: string
  onDraft: (text: string) => string | null
  placeholder?: string
  inputMode?: 'text' | 'decimal' | 'numeric'
  className?: string
  suffix?: string
  /** 비운 채로 입력을 마치면 이 값으로 입력한 것으로 본다. 없으면 원래 값으로 되돌린다 */
  emptyAs?: string
}) {
  const id = useId()
  const errId = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const finish = () => {
    if (draft !== null) {
      const text = draft.trim() === '' ? emptyAs : draft
      if (text !== undefined) setError(onDraft(text))
    }
    setDraft(null)
  }

  return (
    <div className={`${s.field} ${className ?? ''}`}>
      <label htmlFor={id} className={s.fieldLabel}>
        {label}
      </label>
      <div className={s.inputWrap}>
        <input
          id={id}
          className={s.input}
          type="text"
          inputMode={inputMode}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={draft ?? value}
          maxLength={16}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errId : undefined}
          onFocus={() => setDraft(value)}
          onChange={(e) => {
            setDraft(e.target.value)
            setError(null)
            onDraft(e.target.value)
          }}
          onBlur={finish}
          onKeyDown={(e) => {
            // 입력은 치는 즉시 반영되므로 Enter와 Escape 모두 입력을 마치기만 한다
            if (e.key === 'Enter' || e.key === 'Escape') {
              e.preventDefault()
              e.currentTarget.blur()
            }
          }}
        />
        {suffix && (
          <span className={s.suffix} aria-hidden="true">
            {suffix}
          </span>
        )}
      </div>
      {error && (
        <p id={errId} className={s.error}>
          {error}
        </p>
      )}
    </div>
  )
}

export function CopyValue({ label, value, unit, aria, onCopy }: { label: string; value: string; unit: string; aria: string; onCopy: () => void }) {
  return (
    <div className={s.stat}>
      <span className={s.statLabel}>{label}</span>
      <button type="button" className={s.statValue} aria-label={aria} onClick={onCopy}>
        {value}
        <span className={s.statUnit}>{unit}</span>
        <Icon name="copy" size={14} className={s.copyIcon} />
      </button>
    </div>
  )
}

const OCTAVES = Array.from({ length: 11 }, (_, i) => i - 1)
const PCS = Array.from({ length: 12 }, (_, i) => i)

export function FrequencyTable({
  a4,
  naming,
  current,
  label,
  octaveLabel,
  cellLabel,
  onCopy,
}: {
  a4: number
  naming: OctaveNaming
  current: number
  label: string
  octaveLabel: string
  cellLabel: (midi: number, hz: string) => string
  onCopy: (hz: string) => void
}) {
  return (
    <div className={s.tableWrap}>
      <table className={s.table} aria-label={label}>
        <thead>
          <tr>
            <th scope="col" className={s.rowHead}>
              {octaveLabel}
            </th>
            {PCS.map((pc) => (
              <th key={pc} scope="col">
                {pcLabel(pc)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {OCTAVES.map((oct) => (
            <tr key={oct}>
              <th scope="row" className={s.rowHead}>
                {displayOctave(oct, naming)}
              </th>
              {PCS.map((pc) => {
                const midi = 12 * (oct + 1) + pc
                if (midi > MIDI_MAX) return <td key={pc} className={s.blank} aria-hidden="true" />
                const hz = formatHz(midiToHz(midi, a4))
                return (
                  <td key={pc}>
                    <button
                      type="button"
                      className={`${s.cell} ${midi === current ? s.cellOn : ''}`}
                      aria-label={cellLabel(midi, hz)}
                      aria-current={midi === current ? 'true' : undefined}
                      onClick={() => onCopy(hz)}
                    >
                      {hz}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
