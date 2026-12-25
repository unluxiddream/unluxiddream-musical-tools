import { useId, useState, type ClipboardEvent } from 'react'
import { Button } from '../../../../components/ui/Button'
import { fmt, useStrings } from '../../../../i18n'
import { emptyRow, MAX_HITS, NOTE_MAX, parsePaste, TEXT_MAX, type HitRow } from '../logic/settings'
import s from '../HitPointTool.module.css'

export type RowStatus = 'empty' | 'invalid' | 'before' | 'ok'

export function HitList({
  rows,
  status,
  placeholder,
  onChange,
  onSort,
  say,
}: {
  rows: readonly HitRow[]
  status: readonly RowStatus[]
  placeholder: string
  onChange: (rows: HitRow[]) => void
  onSort: () => void
  say: (text: string, error?: boolean) => void
}) {
  const t = useStrings().hitPoint
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const pasteId = useId()

  const patchRow = (id: string, p: Partial<HitRow>) => onChange(rows.map((r) => (r.id === id ? { ...r, ...p } : r)))

  /** at 위치에 끼워 넣는다. 최대 개수를 넘으면 자르고 알린다 */
  const insert = (added: HitRow[], at: number, replace = 0) => {
    const room = MAX_HITS - (rows.length - replace)
    const take = added.slice(0, Math.max(0, room))
    if (take.length < added.length) say(fmt(t.hits.limit, { n: MAX_HITS }), true)
    if (!take.length) return 0
    const next = [...rows]
    next.splice(at, replace, ...take)
    onChange(next)
    return take.length
  }

  const onTimePaste = (e: ClipboardEvent<HTMLInputElement>, index: number) => {
    const text = e.clipboardData.getData('text')
    if (!/\r?\n/.test(text.trim())) return
    e.preventDefault()
    const added = parsePaste(text)
    const empty = !rows[index].text.trim() && !rows[index].note.trim()
    const n = insert(added, empty ? index : index + 1, empty ? 1 : 0)
    if (n) say(fmt(t.paste.added, { n }))
  }

  const addPasted = () => {
    const added = parsePaste(pasteText)
    if (!added.length) {
      say(t.paste.nothing, true)
      return
    }
    // 비어 있는 행은 붙여넣은 내용으로 바꾼다
    const kept = rows.filter((r) => r.text.trim() || r.note.trim())
    const room = MAX_HITS - kept.length
    const take = added.slice(0, Math.max(0, room))
    if (take.length < added.length) say(fmt(t.hits.limit, { n: MAX_HITS }), true)
    if (take.length) {
      onChange([...kept, ...take])
      say(fmt(t.paste.added, { n: take.length }))
    }
    setPasteText('')
    setPasteOpen(false)
  }

  const clearAll = () => {
    if (!window.confirm(t.hits.clearConfirm)) return
    onChange([emptyRow()])
  }

  return (
    <div className={s.hitList}>
      <ol className={s.rows}>
        {rows.map((r, i) => {
          const n = i + 1
          const st = status[i]
          const bad = st === 'invalid' || st === 'before'
          return (
            <li key={r.id} className={s.row}>
              <span className={s.rowNum} aria-hidden="true">
                {n}
              </span>
              <input
                className={`${s.text} ${s.timeInput} ${st === 'invalid' ? s.invalid : ''}`}
                type="text"
                autoComplete="off"
                spellCheck={false}
                aria-label={fmt(t.hits.time, { n })}
                aria-invalid={bad || undefined}
                placeholder={placeholder}
                value={r.text}
                maxLength={TEXT_MAX}
                onChange={(e) => patchRow(r.id, { text: e.target.value })}
                onPaste={(e) => onTimePaste(e, i)}
              />
              <input
                className={`${s.text} ${s.noteInput}`}
                type="text"
                autoComplete="off"
                aria-label={fmt(t.hits.note, { n })}
                placeholder={t.hits.notePlaceholder}
                value={r.note}
                maxLength={NOTE_MAX}
                onChange={(e) => patchRow(r.id, { note: e.target.value })}
              />
              <button
                type="button"
                className={`${s.mustBtn} ${r.must ? s.mustOn : ''}`}
                aria-pressed={r.must}
                aria-label={fmt(t.hits.must, { n })}
                title={fmt(t.hits.must, { n })}
                onClick={() => patchRow(r.id, { must: !r.must })}
              >
                {r.must ? '★' : '☆'}
              </button>
              <Button
                iconOnly
                icon="close"
                variant="ghost"
                className={s.removeBtn}
                onClick={() => onChange(rows.length > 1 ? rows.filter((x) => x.id !== r.id) : [emptyRow()])}
              >
                {fmt(t.hits.remove, { n })}
              </Button>
              {bad && <p className={s.rowError}>{st === 'invalid' ? t.hits.invalid : t.hits.beforeStart}</p>}
            </li>
          )
        })}
      </ol>

      <div className={s.listActions}>
        <Button icon="plus" onClick={() => insert([emptyRow()], rows.length)} disabled={rows.length >= MAX_HITS}>
          {t.hits.add}
        </Button>
        <Button onClick={() => setPasteOpen((o) => !o)} aria-expanded={pasteOpen} aria-controls={pasteId}>
          {t.hits.paste}
        </Button>
        <Button onClick={onSort}>{t.hits.sort}</Button>
        <Button variant="ghost" icon="trash" onClick={clearAll}>
          {t.hits.clear}
        </Button>
      </div>

      {pasteOpen && (
        <div id={pasteId} className={s.pastePanel}>
          <label className={s.field}>
            <span className={s.fieldLabel}>{t.paste.label}</span>
            <textarea
              className={s.textarea}
              rows={6}
              spellCheck={false}
              value={pasteText}
              placeholder={`${placeholder} …\n*${placeholder} …`}
              onChange={(e) => setPasteText(e.target.value)}
            />
          </label>
          <p className={s.small}>{t.paste.hint}</p>
          <div className={s.listActions}>
            <Button variant="primary" onClick={addPasted}>
              {t.paste.add}
            </Button>
            <Button variant="ghost" onClick={() => setPasteOpen(false)}>
              {t.paste.cancel}
            </Button>
          </div>
        </div>
      )}

      <p className={s.small}>{t.hits.hint}</p>
    </div>
  )
}
