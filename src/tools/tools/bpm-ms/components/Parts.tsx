import { useId, useState, type ReactNode } from 'react'
import { Button } from '../../../../components/ui/Button'
import { fmt, useStrings } from '../../../../i18n'
import { BPM_MAX, BPM_MIN, formatBpm, parseNumber, inBpmRange } from '../logic/calc'
import s from '../BpmMsTool.module.css'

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

export interface Cell {
  text: string
  aria: string
  onClick: () => void
}

/** 첫 열은 행 이름, 나머지는 누를 수 있는 값. null이면 빈 칸 */
export function ValueTable({
  label,
  headers,
  rows,
}: {
  label: string
  headers: readonly string[]
  rows: readonly { key: string; label: string; cells: readonly (Cell | null)[] }[]
}) {
  return (
    <div className={s.tableWrap}>
      <table className={s.table} aria-label={label}>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={h} scope="col" className={i === 0 ? s.rowHead : undefined}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row" className={s.rowHead}>
                {r.label}
              </th>
              {r.cells.map((c, i) =>
                c ? (
                  <td key={i}>
                    <button type="button" className={s.value} aria-label={c.aria} onClick={c.onClick}>
                      {c.text}
                    </button>
                  </td>
                ) : (
                  <td key={i} className={s.blank} aria-hidden="true">
                    –
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** 큰 템포 입력. 범위 안의 숫자를 치는 즉시 반영하고, 벗어나면 입력을 마칠 때 맞춘다. */
export function TempoInput({
  bpm,
  onBpm,
  onCommit,
}: {
  bpm: number
  onBpm: (v: number) => void
  onCommit: (text: string) => number
}) {
  const t = useStrings().bpmMs.tempo
  const [text, setText] = useState(formatBpm(bpm))
  const [seen, setSeen] = useState(bpm)
  if (seen !== bpm) {
    setSeen(bpm)
    if (parseNumber(text) !== bpm) setText(formatBpm(bpm))
  }

  const commit = () => setText(formatBpm(onCommit(text)))

  return (
    <div className={s.tempo}>
      <Button iconOnly icon="minus" className={s.stepBtn} onClick={() => onCommit(String(bpm - 1))}>
        {t.minus}
      </Button>
      <div className={s.tempoCenter}>
        <input
          className={s.tempoInput}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          aria-label={fmt(t.input, { min: BPM_MIN, max: BPM_MAX })}
          value={text}
          maxLength={7}
          onChange={(e) => {
            setText(e.target.value)
            const v = parseNumber(e.target.value)
            if (v !== null && inBpmRange(v)) onBpm(v)
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
            } else if (e.key === 'Escape') {
              e.preventDefault()
              setText(formatBpm(bpm))
            }
          }}
        />
        <p className={s.caption}>{t.caption}</p>
      </div>
      <Button iconOnly icon="plus" className={s.stepBtn} onClick={() => onCommit(String(bpm + 1))}>
        {t.plus}
      </Button>
    </div>
  )
}
