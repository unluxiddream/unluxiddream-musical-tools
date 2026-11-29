import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { SegmentedControl } from '../../../components/ui/SegmentedControl'
import { Toast } from '../../../components/ui/Toast'
import { useToast } from '../../../components/ui/useToast'
import { fmt, useStrings } from '../../../i18n'
import { copyText } from '../../../lib/clipboard'
import { readJSON, writeJSON } from '../../../lib/storage'
import { Section, TempoInput, ValueTable, type Cell } from './components/Parts'
import {
  barMs,
  barQuarters,
  BPM_MAX,
  BPM_MIN,
  clampBpm,
  DENOMINATORS,
  DIVISIONS,
  FEELS,
  formatBpm,
  formatValue,
  inBpmRange,
  msToBpm,
  msToBpmForNote,
  noteLabel,
  noteMs,
  NUMERATORS,
  parseNumber,
  PRE_DELAYS,
  preDelayMs,
  reverbRows,
  SAMPLE_RATES,
  tap,
  UNITS,
  type TapState,
  type Unit,
} from './logic/calc'
import { sanitizeBpmMsSettings, type BpmMsSettings } from './logic/settings'
import s from './BpmMsTool.module.css'

const SETTINGS_KEY = 'bpm-ms:settings'

function useMessage() {
  const [message, setMessage] = useState<{ text: string; n: number } | null>(null)
  useEffect(() => {
    if (!message) return
    const id = window.setTimeout(() => setMessage(null), 4000)
    return () => window.clearTimeout(id)
  }, [message])
  const say = (text: string) => setMessage((m) => ({ text, n: (m?.n ?? 0) + 1 }))
  return { message, say }
}

export default function BpmMsTool() {
  const strings = useStrings()
  const t = strings.bpmMs
  const [settings, setSettings] = useState<BpmMsSettings>(() => sanitizeBpmMsSettings(readJSON(SETTINGS_KEY, null)))
  const { bpm, meter, unit, sampleRate, preDelay, reverseText } = settings
  const { message, say } = useMessage()
  const { toast, show: showToast, clear: clearToast } = useToast()
  const tapRef = useRef<TapState>([])

  useEffect(() => {
    writeJSON(SETTINGS_KEY, settings)
  }, [settings])

  const patch = (p: Partial<BpmMsSettings>) => setSettings((prev) => ({ ...prev, ...p }))

  /** 범위를 맞춰 템포를 정하고, 실제로 정해진 값을 돌려준다 */
  const setTempo = (v: number): number => {
    const c = clampBpm(v)
    patch({ bpm: c.value })
    if (c.clamped) say(fmt(t.tempo.clamped, { min: BPM_MIN, max: BPM_MAX, value: formatBpm(c.value) }))
    return c.value
  }
  const commitTempoText = (text: string): number => {
    const v = parseNumber(text)
    if (v === null) {
      say(t.tempo.invalid)
      return bpm
    }
    return setTempo(v)
  }
  const onTap = () => {
    const r = tap(tapRef.current, performance.now())
    tapRef.current = r.state
    if (r.bpm) setTempo(r.bpm.value)
  }

  const unitName = (u: Unit) => t.units.names[u]
  const copyCell = (label: string, ms: number, u: Unit): Cell => {
    const value = formatValue(ms, u, sampleRate)
    const vars = { label, value, unit: unitName(u) }
    return {
      text: value,
      aria: fmt(t.copy.label, vars),
      onClick: () => {
        void copyText(value).then((ok) => (ok ? showToast(t.copy.done) : showToast(t.copy.fail, true)))
      },
    }
  }

  const meterText = `${meter.num}/${meter.den}`
  const barLabel = fmt(t.delay.bar, { meter: meterText })

  const delayRows = [
    { key: 'bar', label: barLabel, cells: [copyCell(barLabel, barMs(bpm, meter), unit), null, null] },
    ...DIVISIONS.map((div) => ({
      key: String(div),
      label: `1/${div}`,
      cells: FEELS.map((f) => copyCell(noteLabel(div, f), noteMs(bpm, div, f), unit)),
    })),
  ]

  const reverbUnit: Unit = unit === 'hz' ? 'ms' : unit
  const preMs = preDelayMs(bpm, preDelay)
  const reverb = reverbRows(bpm, meter, preDelay).map((r) => {
    const name = r.key === 'bar' || r.key === 'bars2' ? `${t.reverb.lengths[r.key]} (${meterText})` : t.reverb.lengths[r.key]
    return {
      key: r.key,
      label: name,
      cells: [
        copyCell(`${name} ${t.reverb.total}`, r.total, reverbUnit),
        copyCell(`${name} ${t.reverb.decay}`, r.decay, reverbUnit),
      ],
    }
  })
  const preCell = copyCell(`${t.reverb.preDelay} 1/${preDelay}`, preMs, reverbUnit)

  const reverseMs = parseNumber(reverseText)
  const reverseValid = reverseMs !== null && reverseMs > 0
  const applyCell = (label: string, v: number): Cell | null =>
    inBpmRange(v)
      ? {
          text: formatBpm(v),
          aria: fmt(t.reverse.apply, { label, bpm: formatBpm(v) }),
          onClick: () => say(fmt(t.reverse.applied, { value: formatBpm(setTempo(v)) })),
        }
      : null
  const reverseRows =
    reverseMs !== null && reverseMs > 0
      ? [
        { key: 'bar', label: barLabel, cells: [applyCell(barLabel, msToBpm(reverseMs, barQuarters(meter))), null, null] },
        ...DIVISIONS.map((div) => ({
          key: String(div),
          label: `1/${div}`,
          cells: FEELS.map((f) => applyCell(noteLabel(div, f), msToBpmForNote(reverseMs, div, f))),
        })),
      ]
    : []

  const feelHeaders = [t.delay.note, ...FEELS.map((f) => t.delay.feels[f])]

  return (
    <div className={s.page}>
      <header className={s.head}>
        <h1 className={s.title}>{strings.tools['bpm-ms'].name}</h1>
        <p className={s.intro}>{t.intro}</p>
      </header>

      <div className={s.layout}>
        <div className={s.side}>
          <div className={s.main}>
            <TempoInput bpm={bpm} onBpm={(v) => patch({ bpm: v })} onCommit={commitTempoText} />
            <div className={s.tapGroup}>
              <Button className={s.tapBtn} onClick={onTap} aria-label={t.tap.label}>
                {t.tap.button}
              </Button>
              <Button onClick={() => setTempo(bpm * 2)} aria-label={t.tap.double}>
                ×2
              </Button>
              <Button onClick={() => setTempo(bpm / 2)} aria-label={t.tap.half}>
                ÷2
              </Button>
            </div>
            <div className={s.field}>
              <span className={s.fieldLabel}>{t.meter.label}</span>
              <div className={s.meterSelects}>
                <select
                  className={s.select}
                  aria-label={t.meter.numerator}
                  value={meter.num}
                  onChange={(e) => patch({ meter: { ...meter, num: Number(e.target.value) } })}
                >
                  {NUMERATORS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <span className={s.slash} aria-hidden="true">
                  /
                </span>
                <select
                  className={s.select}
                  aria-label={t.meter.denominator}
                  value={meter.den}
                  onChange={(e) => patch({ meter: { ...meter, den: Number(e.target.value) } })}
                >
                  {DENOMINATORS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <p className={s.small}>{t.meter.hint}</p>
            </div>
            <p className={s.message} role="status" aria-live="polite">
              {message ? <span key={message.n}>{message.text}</span> : null}
            </p>
          </div>

          <Section title={t.reverse.title}>
            <label className={s.field}>
              <span className={s.fieldLabel}>{t.reverse.input}</span>
              <input
                className={s.text}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                placeholder={t.reverse.placeholder}
                value={reverseText}
                maxLength={12}
                onChange={(e) => patch({ reverseText: e.target.value })}
              />
            </label>
            {reverseText.trim() === '' ? (
              <p className={s.small}>{t.reverse.empty}</p>
            ) : !reverseValid ? (
              <p className={s.error}>{t.reverse.invalid}</p>
            ) : (
              <>
                <p className={s.small}>{t.reverse.hint}</p>
                <ValueTable label={t.reverse.title} headers={feelHeaders} rows={reverseRows} />
              </>
            )}
          </Section>
        </div>

        <div className={s.results}>
          <div className={s.unitBar}>
            <SegmentedControl<Unit>
              label={t.units.label}
              value={unit}
              onChange={(u) => patch({ unit: u })}
              options={UNITS.map((u) => ({ value: u, label: unitName(u) }))}
            />
            {unit === 'samples' && (
              <select
                className={s.select}
                aria-label={t.units.sampleRate}
                value={sampleRate}
                onChange={(e) => patch({ sampleRate: Number(e.target.value) as BpmMsSettings['sampleRate'] })}
              >
                {SAMPLE_RATES.map((r) => (
                  <option key={r} value={r}>
                    {`${r / 1000} kHz`}
                  </option>
                ))}
              </select>
            )}
          </div>

          <Section title={t.delay.title} aside={<span className={s.unitTag}>{unitName(unit)}</span>}>
            <ValueTable label={t.delay.title} headers={feelHeaders} rows={delayRows} />
          </Section>

          <Section title={t.reverb.title} aside={<span className={s.unitTag}>{unitName(reverbUnit)}</span>}>
            <div className={s.preRow}>
              <span className={s.fieldLabel}>{t.reverb.preDelay}</span>
              <SegmentedControl<number>
                label={t.reverb.preDelay}
                value={preDelay}
                onChange={(v) => patch({ preDelay: v as BpmMsSettings['preDelay'] })}
                options={PRE_DELAYS.map((p) => ({ value: p, label: `1/${p}` }))}
              />
              <button type="button" className={`${s.value} ${s.preValue}`} aria-label={preCell.aria} onClick={preCell.onClick}>
                {preCell.text}
              </button>
            </div>
            <ValueTable label={t.reverb.title} headers={[t.reverb.length, t.reverb.total, t.reverb.decay]} rows={reverb} />
            <p className={s.small}>{t.reverb.hint}</p>
            {unit === 'hz' && <p className={s.small}>{t.reverb.hzFallback}</p>}
          </Section>
        </div>
      </div>

      <Toast toast={toast} onDone={clearToast} />
    </div>
  )
}
