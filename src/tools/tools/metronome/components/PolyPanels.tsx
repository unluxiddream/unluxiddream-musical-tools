import { useId } from 'react'
import { Button } from '../../../../components/ui/Button'
import { SegmentedControl } from '../../../../components/ui/SegmentedControl'
import { SOUNDS, type SoundId } from '../../../../audio/sounds'
import { fmt, useStrings } from '../../../../i18n'
import { formatPan } from '../../../train/panning/logic'
import type { Meter } from '../logic/meter'
import {
  countOptionAllowed,
  POLY_MAX,
  POLY_MIN,
  QUICK_RATIOS,
  ratioAllowed,
  type PolyLayer,
  type PolySettings,
  type PolySpan,
} from '../logic/poly'
import { LEVEL_DB_MAX, LEVEL_DB_MIN } from '../logic/settings'
import type { NoteValue } from '../logic/tempo'
import s from '../MetronomeTool.module.css'
import { MeterFields, ReferenceField, Section } from './Panels'

const COUNTS = Array.from({ length: POLY_MAX - POLY_MIN + 1 }, (_, i) => i + POLY_MIN)

interface RatioProps {
  settings: PolySettings
  onRatio: (a: number, b: number) => void
  onSwap: () => void
  onSpan: (span: PolySpan) => void
  onMeter: (m: Meter) => void
  onReference: (r: NoteValue) => void
}

/** 비율 N:M, 자주 쓰는 비율, A/B 맞바꾸기, 구간(1박 / 1마디), 박자(1마디일 때), 기준 음표 */
export function RatioPanel({ settings, onRatio, onSwap, onSpan, onMeter, onReference }: RatioProps) {
  const t = useStrings().metronome.poly
  const [a, b] = settings.layers.map((l) => l.count)
  const aId = useId()
  const bId = useId()

  const countSelect = (layer: 0 | 1, id: string, label: string) => (
    <div className={s.ratioField}>
      <label htmlFor={id} className={s.fieldLabel}>
        {label}
      </label>
      <select
        id={id}
        className={s.select}
        value={settings.layers[layer].count}
        onChange={(e) => {
          const n = Number(e.target.value)
          if (layer === 0) onRatio(n, b)
          else onRatio(a, n)
        }}
      >
        {COUNTS.map((n) => (
          <option key={n} value={n} disabled={n !== settings.layers[layer].count && !countOptionAllowed(settings, layer, n)}>
            {n}
          </option>
        ))}
      </select>
    </div>
  )

  return (
    <Section title={t.ratio}>
      <div className={s.field}>
        <span className={s.fieldLabel}>{t.quick}</span>
        <div className={s.chips}>
          {QUICK_RATIOS.map(([x, y]) => {
            const ok = ratioAllowed(settings, x, y)
            return (
              <button
                key={`${x}:${y}`}
                type="button"
                className={s.chip}
                aria-pressed={a === x && b === y}
                disabled={!ok}
                title={ok ? undefined : t.unavailable}
                onClick={() => onRatio(x, y)}
              >
                {x}:{y}
              </button>
            )
          })}
        </div>
      </div>

      <div className={s.ratioRow}>
        {countSelect(0, aId, t.countA)}
        <span className={s.ratioColon} aria-hidden="true">
          :
        </span>
        {countSelect(1, bId, t.countB)}
        <Button icon="convert" onClick={onSwap} disabled={!ratioAllowed(settings, b, a)}>
          {t.swap}
        </Button>
      </div>

      <div className={s.field}>
        <span className={s.fieldLabel}>{t.span}</span>
        <SegmentedControl<PolySpan>
          label={t.span}
          value={settings.span}
          onChange={onSpan}
          options={(['beat', 'bar'] as const).map((v) => ({ value: v, label: t.spans[v] }))}
        />
        <p className={s.small}>{fmt(t.spanHint, { a, b })}</p>
      </div>

      {settings.span === 'bar' && <MeterFields meter={settings.meter} onMeter={onMeter} />}

      <ReferenceField value={settings.ref} onChange={onReference} hint={t.referenceHint} />
    </Section>
  )
}

interface LayerProps {
  name: 'A' | 'B'
  layer: PolyLayer
  onChange: (patch: Partial<PolyLayer>) => void
  onPreview: (id: SoundId) => void
}

/** 레이어 하나: 소리(미리 듣기), 볼륨, 팬, 솔로, 뮤트 */
export function LayerPanel({ name, layer, onChange, onPreview }: LayerProps) {
  const strings = useStrings()
  const t = strings.metronome.poly
  const names = strings.metronome.sound.names
  const id = useId()
  const db = Math.round(layer.volumeDb)
  const dbText = `${db < 0 ? '−' : ''}${Math.abs(db)} dB`

  return (
    <Section title={fmt(t.layer, { name })}>
      <div className={s.field}>
        <label htmlFor={`${id}-s`} className={s.fieldLabel}>
          {t.sound}
        </label>
        <div className={s.inline}>
          <select
            id={`${id}-s`}
            className={`${s.select} ${s.grow}`}
            value={layer.sound}
            onChange={(e) => onChange({ sound: e.target.value as SoundId })}
          >
            {SOUNDS.map((x) => (
              <option key={x.id} value={x.id}>
                {names[x.id]}
              </option>
            ))}
          </select>
          <Button iconOnly icon="play" onClick={() => onPreview(layer.sound)}>
            {fmt(strings.metronome.sound.preview, { name: names[layer.sound] })}
          </Button>
        </div>
      </div>

      <div className={s.volumes}>
        <label htmlFor={`${id}-v`} className={s.fieldLabel}>
          {t.volume}
        </label>
        <input
          id={`${id}-v`}
          type="range"
          className={s.range}
          min={LEVEL_DB_MIN}
          max={LEVEL_DB_MAX}
          step={1}
          value={layer.volumeDb}
          aria-valuetext={dbText}
          onChange={(e) => onChange({ volumeDb: Number(e.target.value) })}
        />
        <output className={s.volValue} htmlFor={`${id}-v`}>
          {dbText}
        </output>
        <label htmlFor={`${id}-p`} className={s.fieldLabel}>
          {t.pan}
        </label>
        <input
          id={`${id}-p`}
          type="range"
          className={s.range}
          min={-100}
          max={100}
          step={5}
          value={layer.pan}
          aria-valuetext={formatPan(layer.pan)}
          onChange={(e) => onChange({ pan: Number(e.target.value) })}
          onDoubleClick={() => onChange({ pan: 0 })}
        />
        <output className={s.volValue} htmlFor={`${id}-p`}>
          {formatPan(layer.pan)}
        </output>
      </div>

      <div className={s.chips}>
        <button type="button" className={s.chip} aria-pressed={layer.solo} onClick={() => onChange({ solo: !layer.solo })}>
          {t.solo}
        </button>
        <button
          type="button"
          className={`${s.chip} ${s.muteChip}`}
          aria-pressed={layer.mute}
          onClick={() => onChange({ mute: !layer.mute })}
        >
          {t.mute}
        </button>
      </div>
    </Section>
  )
}
