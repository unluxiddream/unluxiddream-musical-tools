import { useId, useRef, useState } from 'react'
import { Button } from '../../../../components/ui/Button'
import { SegmentedControl } from '../../../../components/ui/SegmentedControl'
import { fmt, useStrings } from '../../../../i18n'
import type { MidiDevice, MidiStatus } from '../../../../lib/midi/useMidi'
import type { ParseError } from '../../../../music/notation/parse'
import type { Candidate } from '../logic/detect'
import { MODES, type Mode } from '../logic/keys'
import { STYLE_OPTIONS } from '../logic/naming'

type StyleKey = keyof typeof STYLE_OPTIONS
import type { Notation } from '../logic/rank'
import type { ChordSettings } from '../logic/settings'
import s from '../ChordFinderTool.module.css'
import { funcText, nameOf, romanOf, type LabelCtx } from './labels'

const TONICS = ['C', 'C#/D♭', 'D', 'D#/E♭', 'E', 'F', 'F#/G♭', 'G', 'G#/A♭', 'A', 'A#/B♭', 'B']

export function KeyBar({
  settings,
  onChange,
  menu,
}: {
  settings: ChordSettings
  onChange: (patch: Partial<ChordSettings>) => void
  menu: React.ReactNode
}) {
  const t = useStrings().chordFinder
  const tonicId = useId()
  const modeId = useId()
  return (
    <div className={s.keyBar}>
      <div className={s.keyField}>
        <label htmlFor={tonicId} className={s.fieldLabel}>
          {t.key.tonic}
        </label>
        <select
          id={tonicId}
          className={s.select}
          value={settings.tonicPc ?? ''}
          onChange={(e) => onChange({ tonicPc: e.target.value === '' ? null : Number(e.target.value) })}
        >
          <option value="">{t.key.none}</option>
          {TONICS.map((name, pc) => (
            <option key={pc} value={pc}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div className={s.keyField}>
        <label htmlFor={modeId} className={s.fieldLabel}>
          {t.key.mode}
        </label>
        <select
          id={modeId}
          className={s.select}
          value={settings.mode}
          disabled={settings.tonicPc === null}
          onChange={(e) => onChange({ mode: e.target.value as Mode })}
        >
          {MODES.map((m) => (
            <option key={m} value={m}>
              {t.modes[m]}
            </option>
          ))}
        </select>
      </div>
      <div className={s.keyField}>
        <span className={s.fieldLabel}>{t.key.notation}</span>
        <SegmentedControl<Notation>
          label={t.key.notation}
          value={settings.notation}
          onChange={(notation) => onChange({ notation })}
          options={[
            { value: 'classical', label: t.key.classical },
            { value: 'jazz', label: t.key.jazz },
          ]}
        />
      </div>
      <div className={s.keyMenu}>{menu}</div>
    </div>
  )
}

const SHOWN = 5
const MAX = 20

export function CandidateList({
  candidates,
  selectedId,
  onSelect,
  ctx,
  emptyText,
}: {
  candidates: readonly Candidate[]
  selectedId: string | null
  onSelect: (id: string) => void
  ctx: LabelCtx
  emptyText: string
}) {
  const t = useStrings().chordFinder
  const [more, setMore] = useState(false)
  const list = candidates.slice(0, more ? MAX : SHOWN)
  const rest = Math.min(MAX, candidates.length) - SHOWN
  return (
    <section className={s.section} aria-label={t.candidates}>
      <h2 className={s.sectionTitle}>{t.candidates}</h2>
      {candidates.length === 0 ? (
        <p className={s.candEmpty}>{emptyText}</p>
      ) : (
        <ol className={`${s.candList} ${more ? s.candWrap : ''}`}>
          {list.map((c) => {
            const roman = romanOf(c, ctx)
            const fn = ctx.key ? funcText(c, ctx) : ''
            return (
              <li key={c.id}>
                <button type="button" className={s.cand} aria-pressed={c.id === selectedId} onClick={() => onSelect(c.id)}>
                  <span className={s.candTop}>
                    <span className={s.candName}>{nameOf(c, ctx)}</span>
                    {roman && <span className={s.candRoman}>{roman}</span>}
                  </span>
                  {fn && <span className={s.candFunc}>{fn}</span>}
                </button>
              </li>
            )
          })}
        </ol>
      )}
      {rest > 0 && (
        <button type="button" className={s.linkBtn} onClick={() => setMore((m) => !m)} aria-expanded={more}>
          {more ? t.less : fmt(t.more, { n: rest })}
        </button>
      )}
    </section>
  )
}

export function HistoryLine({
  items,
  onLoad,
  onClear,
}: {
  items: readonly { id: number; label: string }[]
  onLoad: (id: number) => void
  onClear: () => void
}) {
  const t = useStrings().chordFinder.history
  return (
    <div className={s.history} role="group" aria-label={t.title}>
      <span className={s.historyTitle}>{t.title}</span>
      <ol className={s.historyList}>
        {items.length === 0 && <li className={s.small}>{t.empty}</li>}
        {items.map((h, i) => (
          <li key={h.id}>
            {i > 0 && (
              <span className={s.historyArrow} aria-hidden="true">
                →
              </span>
            )}
            <button type="button" className={s.historyItem} onClick={() => onLoad(h.id)} aria-label={fmt(t.load, { label: h.label })}>
              {h.label}
            </button>
          </li>
        ))}
      </ol>
      {items.length > 0 && (
        <button type="button" className={s.linkBtn} onClick={onClear}>
          {t.clear}
        </button>
      )}
    </div>
  )
}

export function NoteInput({
  german,
  movable,
  autoText,
  onSubmit,
}: {
  german: boolean
  movable: boolean
  autoText: string
  onSubmit: (text: string) => ParseError[]
}) {
  const t = useStrings().chordFinder.input
  const [text, setText] = useState(autoText)
  const [errors, setErrors] = useState<ParseError[]>([])
  const [focused, setFocused] = useState(false)
  const [prevAuto, setPrevAuto] = useState(autoText)
  if (autoText !== prevAuto) {
    setPrevAuto(autoText)
    if (!focused) {
      setText(autoText)
      setErrors([])
    }
  }
  const backRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const errId = useId()

  const segments: { text: string; err: boolean }[] = []
  let pos = 0
  for (const e of [...errors].sort((a, b) => a.start - b.start)) {
    if (e.start > pos) segments.push({ text: text.slice(pos, e.start), err: false })
    segments.push({ text: text.slice(e.start, e.end), err: true })
    pos = e.end
  }
  if (pos < text.length) segments.push({ text: text.slice(pos), err: false })
  const messages = [...new Set(errors.map((e) => `"${e.text}": ${t.errors[e.reason]}`))]

  return (
    <div className={s.inputBlock}>
      <form
        className={s.inputRow}
        onSubmit={(e) => {
          e.preventDefault()
          setErrors(onSubmit(text))
        }}
      >
        <label htmlFor={id} className="visually-hidden">
          {t.label}
        </label>
        <div className={s.inputWrap}>
          <div className={s.inputBack} ref={backRef} aria-hidden="true">
            {segments.map((seg, i) => (
              <span key={i} className={seg.err ? s.errMark : undefined}>
                {seg.text}
              </span>
            ))}
          </div>
          <input
            id={id}
            className={s.noteInput}
            type="text"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder={t.placeholder}
            value={text}
            aria-invalid={errors.length ? true : undefined}
            aria-describedby={errors.length ? errId : undefined}
            onChange={(e) => {
              setText(e.target.value)
              setErrors([])
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onScroll={(e) => {
              if (backRef.current) backRef.current.scrollLeft = e.currentTarget.scrollLeft
            }}
          />
        </div>
        {german && <span className={s.badge}>{t.german}</span>}
        {movable && <span className={s.badge}>{t.movable}</span>}
        <Button type="submit">{t.submit}</Button>
      </form>
      {messages.length > 0 && (
        <p id={errId} className={s.error} role="alert">
          {messages.join(' ')}
        </p>
      )}
    </div>
  )
}

export function MidiPanel({
  status,
  devices,
  deviceId,
  sustain,
  onConnect,
  onDevice,
  onSustain,
}: {
  status: MidiStatus
  devices: readonly MidiDevice[]
  deviceId: string
  sustain: boolean
  onConnect: () => void
  onDevice: (id: string) => void
  onSustain: (v: boolean) => void
}) {
  const t = useStrings().chordFinder.midi
  const id = useId()
  return (
    <section className={s.midi} aria-label={t.title}>
      <span className={`${s.midiDot} ${status === 'ready' && devices.length ? s.midiOn : ''}`} aria-hidden="true" />
      <strong className={s.midiTitle}>{t.title}</strong>
      {status === 'unsupported' && <p className={s.small}>{t.unsupported}</p>}
      {(status === 'idle' || status === 'denied') && (
        <>
          <Button onClick={onConnect}>{t.connect}</Button>
          {status === 'denied' && <p className={s.error}>{t.denied}</p>}
        </>
      )}
      {status === 'requesting' && <p className={s.small}>{t.requesting}</p>}
      {status === 'ready' && (
        <>
          {devices.length === 0 ? (
            <p className={s.small}>{t.noDevice}</p>
          ) : (
            <>
              <span className={s.small}>{t.ready}</span>
              <label htmlFor={id} className="visually-hidden">
                {t.device}
              </label>
              <select id={id} className={s.select} value={deviceId} onChange={(e) => onDevice(e.target.value)}>
                <option value="all">{t.all}</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </>
          )}
          <label className={s.check}>
            <input type="checkbox" checked={sustain} onChange={(e) => onSustain(e.target.checked)} />
            {t.sustain}
          </label>
        </>
      )}
    </section>
  )
}

export function SettingsPanel({
  settings,
  onChange,
}: {
  settings: ChordSettings
  onChange: (patch: Partial<ChordSettings>) => void
}) {
  const t = useStrings().chordFinder.settings
  const rows: { key: StyleKey; label: string }[] = [
    { key: 'maj7', label: t.maj7 },
    { key: 'minor', label: t.minor },
    { key: 'halfDim', label: t.halfDim },
    { key: 'dim', label: t.dim },
    { key: 'aug', label: t.aug },
  ]
  const examples: Record<StyleKey, (v: string) => string> = {
    maj7: (v) => `C${v}`,
    minor: (v) => `C${v}`,
    halfDim: (v) => (v === 'ø' ? 'Cø' : `C${v}`),
    dim: (v) => `C${v}`,
    aug: (v) => `C${v}`,
  }
  const noKey = settings.tonicPc === null
  return (
    <section className={s.settings} aria-label={t.title}>
      <h2 className={s.sectionTitle}>{t.title}</h2>
      <fieldset className={s.fieldset}>
        <legend className={s.fieldLabel}>{t.style}</legend>
        {rows.map((r) => (
          <div key={r.key} className={s.styleRow}>
            <span className={s.styleLabel}>{r.label}</span>
            <SegmentedControl<string>
              label={r.label}
              value={settings.style[r.key]}
              onChange={(v) => onChange({ style: { ...settings.style, [r.key]: v } })}
              options={(STYLE_OPTIONS[r.key] as readonly string[]).map((v) => ({ value: v, label: examples[r.key](v) }))}
            />
          </div>
        ))}
      </fieldset>
      <fieldset className={`${s.fieldset} ${s.tight}`}>
        <legend className={s.fieldLabel}>{t.octave}</legend>
        <label className={s.check}>
          <input type="radio" name="octave-naming" checked={settings.naming === 'scientific'} onChange={() => onChange({ naming: 'scientific' })} />
          {t.scientific}
        </label>
        <label className={s.check}>
          <input type="radio" name="octave-naming" checked={settings.naming === 'yamaha'} onChange={() => onChange({ naming: 'yamaha' })} />
          {t.yamaha}
        </label>
      </fieldset>
      <div className={s.tight}>
        <label className={s.check}>
          <input type="checkbox" checked={settings.german} onChange={(e) => onChange({ german: e.target.checked })} />
          {t.german}
        </label>
        <label className={s.check}>
          <input type="checkbox" checked={!noKey && settings.movable} disabled={noKey} onChange={(e) => onChange({ movable: e.target.checked })} />
          {t.movable}
        </label>
        {noKey && <p className={`${s.small} ${s.checkHint}`}>{t.movableDisabled}</p>}
        <label className={s.check}>
          <input type="checkbox" checked={settings.keySound} onChange={(e) => onChange({ keySound: e.target.checked })} />
          {t.keySound}
        </label>
      </div>
    </section>
  )
}
