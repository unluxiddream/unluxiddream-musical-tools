import { useId, useState, type ReactNode } from 'react'
import { Button } from '../../../../components/ui/Button'
import { SegmentedControl } from '../../../../components/ui/SegmentedControl'
import { fmt, useStrings } from '../../../../i18n'
import { volumeToDb } from '../../../../audio/gain'
import { SOUNDS, type SoundId } from '../../../../audio/sounds'
import {
  SWING_MAX,
  SWING_MIN,
  subdivisionAllowed,
  subdivisionOptions,
  swingActive,
  type Subdivision,
} from '../logic/bar'
import {
  acceptsGroups,
  defaultReference,
  DENOMINATORS,
  groupPresets,
  isCompound,
  NUMERATOR_MAX,
  NUMERATOR_MIN,
  parseGroups,
  beatsPerBar,
  QUICK_METERS,
  type ClickUnit,
  type Denominator,
  type Meter,
} from '../logic/meter'
import {
  beatSec,
  LEVEL_DB_MAX,
  LEVEL_DB_MIN,
  type FlashMode,
  type LevelVolumes,
  type MetronomeSettings,
} from '../logic/settings'
import { NOTE_ORDER, type NoteValue } from '../logic/tempo'
import s from '../MetronomeTool.module.css'
import { NoteGlyph } from './NoteGlyph'

export function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  const hid = useId()
  return (
    <section className={s.section} aria-labelledby={hid} id={id}>
      <h2 id={hid} className={s.sectionTitle}>
        {title}
      </h2>
      {children}
    </section>
  )
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className={s.field}>
      <span className={s.fieldLabel}>{label}</span>
      {children}
      {hint && <p className={s.small}>{hint}</p>}
    </div>
  )
}

// ── 박자 ───────────────────────────────────────────

interface MeterProps {
  settings: MetronomeSettings
  onMeter: (m: Meter) => void
  onUnit: (u: ClickUnit) => void
  onReference: (r: NoteValue) => void
}

/** 자주 쓰는 박자 + 분자, 분모 선택 (일반, 폴리리듬 공용) */
export function MeterFields({ meter, onMeter }: { meter: Meter; onMeter: (m: Meter) => void }) {
  const t = useStrings().metronome.meter
  const numId = useId()
  const denId = useId()
  return (
    <>
      <Field label={t.quick}>
        <div className={s.chips}>
          {QUICK_METERS.map((m) => (
            <button
              key={`${m.num}/${m.den}`}
              type="button"
              className={s.chip}
              aria-pressed={m.num === meter.num && m.den === meter.den}
              onClick={() => onMeter(m)}
            >
              {m.num}/{m.den}
            </button>
          ))}
        </div>
      </Field>

      <div className={s.meterSelects}>
        <label htmlFor={numId} className={s.fieldLabel}>
          {t.numerator}
        </label>
        <select
          id={numId}
          className={s.select}
          value={meter.num}
          onChange={(e) => onMeter({ num: Number(e.target.value), den: meter.den })}
        >
          {Array.from({ length: NUMERATOR_MAX - NUMERATOR_MIN + 1 }, (_, i) => i + NUMERATOR_MIN).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <span className={s.slash} aria-hidden="true">
          /
        </span>
        <label htmlFor={denId} className={s.fieldLabel}>
          {t.denominator}
        </label>
        <select
          id={denId}
          className={s.select}
          value={meter.den}
          onChange={(e) => onMeter({ num: meter.num, den: Number(e.target.value) as Denominator })}
        >
          {DENOMINATORS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>
    </>
  )
}

/** 템포 기준 음표 선택 (일반, 폴리리듬 공용) */
export function ReferenceField({ value, onChange, hint }: { value: NoteValue; onChange: (r: NoteValue) => void; hint: string }) {
  const strings = useStrings()
  const t = strings.metronome.meter
  const notes = strings.metronome.notes
  return (
    <Field label={t.reference} hint={hint}>
      <div className={s.refControl}>
        <SegmentedControl<NoteValue>
          label={t.reference}
          value={value}
          onChange={onChange}
          options={NOTE_ORDER.map((n) => ({
            value: n,
            label: <NoteGlyph value={n} />,
            ariaLabel: notes[n],
            title: notes[n],
          }))}
        />
      </div>
    </Field>
  )
}

export function MeterPanel({ settings, onMeter, onUnit, onReference }: MeterProps) {
  const strings = useStrings()
  const t = strings.metronome.meter
  const notes = strings.metronome.notes
  const { meter } = settings
  const compound = isCompound(meter)
  const unitNote: NoteValue = meter.den === 16 ? 'sixteenth' : 'eighth'

  return (
    <Section title={t.title}>
      <MeterFields meter={meter} onMeter={onMeter} />

      {compound && (
        <Field label={t.unit}>
          <SegmentedControl<ClickUnit>
            label={t.unit}
            value={settings.unit}
            onChange={onUnit}
            options={[
              {
                value: 'big',
                label: (
                  <span className={s.withNote}>
                    {t.big} <NoteGlyph value={defaultReference(meter, 'big')} />
                  </span>
                ),
                ariaLabel: `${t.big} (${notes[defaultReference(meter, 'big')]})`,
              },
              {
                value: 'unit',
                label: (
                  <span className={s.withNote}>
                    {fmt(t.every, { note: notes[unitNote] })} <NoteGlyph value={unitNote} />
                  </span>
                ),
                ariaLabel: fmt(t.every, { note: notes[unitNote] }),
              },
            ]}
          />
        </Field>
      )}

      <ReferenceField value={settings.ref} onChange={onReference} hint={t.referenceHint} />
    </Section>
  )
}

// ── 강세 ───────────────────────────────────────────

interface AccentProps {
  settings: MetronomeSettings
  onGroups: (groups: readonly number[] | null, id: string) => void
}

export function AccentPanel({ settings, onGroups }: AccentProps) {
  const t = useStrings().metronome.accent
  const { meter, unit } = settings
  const presets = groupPresets(meter, unit)
  const beats = beatsPerBar(meter, unit)
  const [text, setText] = useState(settings.groups && !presets.length ? settings.groups : '')
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()
  const errId = useId()

  const apply = () => {
    const r = parseGroups(text, beats)
    if (r.ok) {
      setError(null)
      onGroups(r.groups, r.groups.join('+'))
      setText(r.groups.join('+'))
    } else {
      setError(
        r.error === 'empty' ? t.errEmpty : r.error === 'format' ? t.errFormat : fmt(t.errSum, { sum: r.sum ?? 0, beats }),
      )
    }
  }

  return (
    <Section title={t.title}>
      <p className={s.help}>{t.help}</p>
      {!acceptsGroups(meter, unit) ? (
        <p className={s.small}>{t.bigOnly}</p>
      ) : presets.length ? (
        <Field label={t.groups}>
          <div className={s.chips}>
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                className={s.chip}
                aria-pressed={settings.groups === p.id}
                onClick={() => onGroups(p.groups, p.id)}
              >
                {p.groups ? p.id : t.first}
              </button>
            ))}
          </div>
        </Field>
      ) : (
        <div className={s.field}>
          <label htmlFor={inputId} className={s.fieldLabel}>
            {t.custom}
          </label>
          <form
            className={s.inline}
            onSubmit={(e) => {
              e.preventDefault()
              apply()
            }}
          >
            <input
              id={inputId}
              className={s.text}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder={t.placeholder}
              value={text}
              maxLength={40}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errId : undefined}
              onChange={(e) => setText(e.target.value)}
            />
            <Button type="submit">{t.apply}</Button>
          </form>
          {error && (
            <p id={errId} className={s.error} role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </Section>
  )
}

// ── 세분과 스윙 ─────────────────────────────────────

interface SubProps {
  settings: MetronomeSettings
  onSub: (sub: Subdivision) => void
  onSwing: (v: number) => void
}

export function SubdivisionPanel({ settings, onSub, onSwing }: SubProps) {
  const t = useStrings().metronome.sub
  const opts = subdivisionOptions(settings.meter, settings.unit)
  const b = beatSec(settings)
  const anyOff = opts.some((o) => !subdivisionAllowed(o, b))
  const swingOn = swingActive(settings.sub)
  const swingId = useId()
  const hintId = useId()

  return (
    <Section title={t.title}>
      <Field label={t.label} hint={anyOff ? t.unavailable : undefined}>
        <SegmentedControl<Subdivision>
          label={t.label}
          value={settings.sub}
          onChange={onSub}
          options={opts.map((o) => {
            const off = !subdivisionAllowed(o, b)
            return {
              value: o,
              label: t.options[o],
              disabled: off,
              title: off ? t.unavailable : undefined,
              ariaLabel: off ? `${t.options[o]} (${t.unavailable})` : undefined,
            }
          })}
        />
      </Field>
      <div className={s.field}>
        <label htmlFor={swingId} className={s.fieldLabel}>
          {t.swing}
        </label>
        <div className={s.rangeRow}>
          <input
            id={swingId}
            type="range"
            className={s.range}
            min={SWING_MIN}
            max={SWING_MAX}
            step={1}
            value={settings.swing}
            disabled={!swingOn}
            aria-describedby={hintId}
            aria-valuetext={`${settings.swing}%`}
            onChange={(e) => onSwing(Number(e.target.value))}
          />
          <input
            type="number"
            className={s.num}
            min={SWING_MIN}
            max={SWING_MAX}
            step={1}
            value={settings.swing}
            disabled={!swingOn}
            aria-label={`${t.swing} (%)`}
            onChange={(e) => onSwing(Number(e.target.value))}
          />
          <span className={s.unit} aria-hidden="true">
            %
          </span>
        </div>
        <p id={hintId} className={s.small}>
          {t.swingHint}
        </p>
      </div>
    </Section>
  )
}

// ── 소리 ───────────────────────────────────────────

interface SoundProps {
  value: SoundId
  onChange: (id: SoundId) => void
  onPreview: (id: SoundId) => void
}

export function SoundPanel({ value, onChange, onPreview }: SoundProps) {
  const t = useStrings().metronome.sound
  const name = useId()
  return (
    <Section title={t.title}>
      <ul className={s.soundList}>
        {SOUNDS.map(({ id }) => (
          <li key={id} className={s.soundRow}>
            <label className={s.soundLabel}>
              <input
                type="radio"
                name={name}
                value={id}
                checked={value === id}
                onChange={() => onChange(id)}
                className={s.radio}
              />
              {t.names[id]}
            </label>
            <Button iconOnly icon="play" variant="ghost" onClick={() => onPreview(id)}>
              {fmt(t.preview, { name: t.names[id] })}
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  )
}

// ── 볼륨 ───────────────────────────────────────────

interface VolumeProps {
  value: LevelVolumes
  onChange: (v: LevelVolumes) => void
  /** 보여 줄 레벨 (폴리리듬은 강, 약만) */
  levels?: readonly ('strong' | 'medium' | 'weak' | 'sub')[]
}

const formatDb = (db: number) => (db === -Infinity ? '−∞ dB' : `${db > 0 ? '+' : db < 0 ? '−' : ''}${Math.abs(Math.round(db))} dB`)

const ALL_LEVELS = ['strong', 'medium', 'weak', 'sub'] as const

export function VolumePanel({ value, onChange, levels = ALL_LEVELS }: VolumeProps) {
  const t = useStrings().metronome.volume
  const id = useId()
  return (
    <Section title={t.title}>
      <div className={s.volumes}>
        <label htmlFor={`${id}-m`} className={s.fieldLabel}>
          {t.master}
        </label>
        <input
          id={`${id}-m`}
          type="range"
          className={s.range}
          min={0}
          max={100}
          step={1}
          value={Math.round(value.master * 100)}
          aria-valuetext={`${Math.round(value.master * 100)}%`}
          onChange={(e) => onChange({ ...value, master: Number(e.target.value) / 100 })}
        />
        <output className={s.volValue} htmlFor={`${id}-m`} title={formatDb(volumeToDb(value.master))}>
          {Math.round(value.master * 100)}%
        </output>
        {levels.map((l) => (
          <div key={l} className={s.volRow}>
            <label htmlFor={`${id}-${l}`} className={s.fieldLabel}>
              {t.levels[l]}
            </label>
            <input
              id={`${id}-${l}`}
              type="range"
              className={s.range}
              min={LEVEL_DB_MIN}
              max={LEVEL_DB_MAX}
              step={1}
              value={value[l]}
              aria-valuetext={formatDb(value[l])}
              onChange={(e) => onChange({ ...value, [l]: Number(e.target.value) })}
            />
            <output className={s.volValue} htmlFor={`${id}-${l}`}>
              {formatDb(value[l])}
            </output>
          </div>
        ))}
      </div>
      <p className={s.small}>{t.hint}</p>
    </Section>
  )
}

// ── 단축키 ─────────────────────────────────────────

export function ShortcutsPanel() {
  const t = useStrings().metronome.shortcuts
  return (
    <Section title={t.title}>
      <ul className={s.shortcuts}>
        {t.items.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </Section>
  )
}

// ── 화면과 재생 ─────────────────────────────────────

interface DisplayProps {
  flash: FlashMode
  countIn: boolean
  reducedMotion: boolean
  onFlash: (f: FlashMode) => void
  onCountIn: (v: boolean) => void
}

export function DisplayPanel({ flash, countIn, reducedMotion, onFlash, onCountIn }: DisplayProps) {
  const t = useStrings().metronome.display
  return (
    <Section title={t.title}>
      <Field label={t.flash} hint={reducedMotion ? t.reduced : t.flashHint}>
        <SegmentedControl<FlashMode>
          label={t.flash}
          value={reducedMotion ? 'off' : flash}
          onChange={onFlash}
          disabled={reducedMotion}
          disabledHint={t.reduced}
          options={(['off', 'first', 'all'] as const).map((f) => ({ value: f, label: t.flashModes[f] }))}
        />
      </Field>
      <label className={s.check}>
        <input type="checkbox" checked={countIn} onChange={(e) => onCountIn(e.target.checked)} />
        {t.countIn}
      </label>
    </Section>
  )
}
