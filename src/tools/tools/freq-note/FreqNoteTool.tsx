import { useEffect, useId, useRef, useState } from 'react'
import { playVoice, type Voice } from '../../../audio/engine'
import { requestAudio } from '../../../audio/safetyGate'
import { sineSource } from '../../../audio/sources/sine'
import { KeyboardDock } from '../../../components/keyboard/KeyboardDock'
import { PianoKeyboard } from '../../../components/keyboard/PianoKeyboard'
import { Button } from '../../../components/ui/Button'
import { Icon } from '../../../components/ui/Icon'
import { IconMenu } from '../../../components/ui/IconMenu'
import { Notice } from '../../../components/ui/Notice'
import { SegmentedControl } from '../../../components/ui/SegmentedControl'
import { Toast } from '../../../components/ui/Toast'
import { useToast } from '../../../components/ui/useToast'
import { fmt, useStrings } from '../../../i18n'
import { copyText } from '../../../lib/clipboard'
import { updateNotation, useNotation } from '../../../lib/notation'
import { readJSON, writeJSON } from '../../../lib/storage'
import { PIANO_HIGH, PIANO_LOW, type OctaveNaming } from '../../../music/pitch'
import { CopyValue, DraftField, FrequencyTable, Section } from './components/Parts'
import {
  A4_PRESETS,
  CENTS_LIMIT,
  formatCents,
  formatHz,
  formatPeriod,
  formatWavelength,
  hzInRange,
  hzRange,
  hzToNearest,
  MIDI_MAX,
  MIDI_MIN,
  midiToHz,
  noteNames,
  parseDecimal,
  parseMidi,
  parseNote,
  type A4,
} from './logic/convert'
import { sanitizeFreqNoteSettings, type FreqNoteSettings } from './logic/settings'
import s from './FreqNoteTool.module.css'

const TOOL_ID = 'freq-note'
const SETTINGS_KEY = 'freq-note:settings'
const UI_KEY = 'freq-note:ui'
const DURATION = 2
const LEVEL_DB = -18

export default function FreqNoteTool() {
  const strings = useStrings()
  const t = strings.freqNote
  const [settings, setSettings] = useState<FreqNoteSettings>(() => sanitizeFreqNoteSettings(readJSON(SETTINGS_KEY, null)))
  const { a4, hz, spelling } = settings
  const { naming } = useNotation()
  const [ui, setUi] = useState(() => {
    const r = readJSON<{ table?: unknown; keyboard?: unknown }>(UI_KEY, {})
    return { table: r.table === true, keyboard: r.keyboard !== false }
  })
  const tableOpen = ui.table
  const setTableOpen = (f: (o: boolean) => boolean) => setUi((u) => ({ ...u, table: f(u.table) }))
  const { toast, show: showToast, clear: clearToast } = useToast()
  const [playing, setPlaying] = useState(false)
  const voiceRef = useRef<Voice | null>(null)
  const tableId = useId()

  useEffect(() => {
    writeJSON(SETTINGS_KEY, settings)
  }, [settings])
  useEffect(() => {
    writeJSON(UI_KEY, ui)
  }, [ui])
  useEffect(() => () => voiceRef.current?.stop(), [])

  const patch = (p: Partial<FreqNoteSettings>) => setSettings((prev) => ({ ...prev, ...p }))

  const { midi, cents } = hzToNearest(hz, a4)
  const names = noteNames(midi, naming, spelling)
  const noteRangeText = {
    lo: noteNames(MIDI_MIN, naming)[0],
    hi: noteNames(MIDI_MAX, naming)[0],
  }

  /** 음을 고른다. cent는 지금 값을 유지 */
  const setNote = (m: number, name: FreqNoteSettings['spelling'] = null) =>
    patch({ hz: midiToHz(m, a4, cents), spelling: name, anchor: 'note' })

  const onHz = (text: string): string | null => {
    const v = parseDecimal(text)
    if (v === null || v <= 0) return t.errors.hzFormat
    if (!hzInRange(v, a4)) {
      const r = hzRange(a4)
      return fmt(t.errors.hzRange, { min: formatHz(r.min), max: formatHz(r.max) })
    }
    patch({ hz: v, anchor: 'hz' })
    return null
  }
  const onNote = (text: string): string | null => {
    const r = parseNote(text, naming)
    if (!r.ok) {
      if (r.reason === 'range') return fmt(t.errors.noteRange, noteRangeText)
      if (r.reason === 'multiple') return t.errors.noteMultiple
      return t.errors.noteUnknown
    }
    setNote(r.midi, r.name)
    return null
  }
  const onCents = (text: string): string | null => {
    const v = parseDecimal(text, true)
    if (v === null || Math.abs(v) > CENTS_LIMIT) return t.errors.cents
    const next = midiToHz(midi, a4, v)
    // C-1 -50 cent처럼 범위 끝에서 밖으로 나가는 경우
    if (!hzInRange(next, a4)) return t.errors.cents
    patch({ hz: next, anchor: 'note' })
    return null
  }
  const onMidi = (text: string): string | null => {
    const v = parseMidi(text)
    if (v === null) return t.errors.midi
    setNote(v)
    return null
  }

  const onA4 = (next: A4) => {
    if (next === a4) return
    // Hz를 유지하려 해도 새 기준음에서 범위를 벗어나면 음과 cent를 유지한다
    const keepHz = settings.anchor === 'hz' && hzInRange(hz, next)
    patch(keepHz ? { a4: next } : { a4: next, hz: midiToHz(midi, next, cents) })
  }

  const copy = (value: string) => {
    void copyText(value).then((ok) => (ok ? showToast(t.copy.done) : showToast(t.copy.fail, true)))
  }

  const togglePlay = async () => {
    if (playing) {
      voiceRef.current?.stop()
      return
    }
    if (!(await requestAudio())) return
    voiceRef.current?.stop()
    const v = playVoice({ toolId: TOOL_ID, createSource: sineSource(hz), duration: DURATION, gainDb: LEVEL_DB })
    voiceRef.current = v
    setPlaying(true)
    void v.ended.then(() => {
      if (voiceRef.current === v) {
        voiceRef.current = null
        setPlaying(false)
      }
    })
  }

  const hzText = formatHz(hz)
  const centsText = formatCents(cents)
  const period = formatPeriod(hz)
  const wave = formatWavelength(hz)
  const others = names.slice(1)

  const settingsPanel = (
    <Section title={t.settings.title}>
      <div className={s.field}>
        <span className={s.fieldLabel}>{t.settings.a4}</span>
        <SegmentedControl<number>
          label={t.settings.a4}
          value={a4}
          onChange={(v) => onA4(v as A4)}
          options={A4_PRESETS.map((v) => ({ value: v, label: String(v) }))}
        />
      </div>
      <div className={s.field}>
        <span className={s.fieldLabel}>{t.settings.octave}</span>
        <SegmentedControl<OctaveNaming>
          label={t.settings.octave}
          value={naming}
          onChange={(v) => updateNotation({ naming: v })}
          options={[
            { value: 'scientific', label: t.settings.scientific },
            { value: 'yamaha', label: t.settings.yamaha },
          ]}
        />
      </div>
      <label className={s.check}>
        <input type="checkbox" checked={ui.keyboard} onChange={(e) => setUi((u) => ({ ...u, keyboard: e.target.checked }))} />
        {t.settings.keyboard}
      </label>
    </Section>
  )

  return (
    <div className={s.page}>
      <header className={s.head}>
        <h1 className={s.title}>{strings.tools['freq-note'].name}</h1>
        <p className={s.intro}>{t.intro}</p>
      </header>

      <IconMenu
        className={s.toolbar}
        label={t.settings.title}
        items={[{ id: 'settings', icon: 'settings', label: t.settings.title, content: () => settingsPanel }]}
      />

      <div className={s.layout}>
        <div className={s.main}>
          <div className={s.summary}>
            <span className="visually-hidden">{t.result.label}: </span>
            <span className={s.summaryNote}>{names[0]}</span>
            <span className={s.summaryCents}>{centsText} cent</span>
            <p className={s.others}>{others.length ? fmt(t.result.others, { names: others.join(', ') }) : ' '}</p>
          </div>

          <fieldset className={s.fields}>
            <legend className="visually-hidden">{t.fields.label}</legend>
            <DraftField className={s.hzField} label={t.fields.hz} value={hzText} onDraft={onHz} inputMode="decimal" suffix="Hz" emptyAs="0" />
            <div className={s.notePair}>
              <DraftField label={t.fields.note} value={names[0]} onDraft={onNote} placeholder={t.fields.notePlaceholder} />
              <DraftField className={s.centsField} label={t.fields.cents} value={centsText} onDraft={onCents} inputMode="decimal" suffix="cent" emptyAs="0" />
            </div>
            <DraftField className={s.midiField} label={t.fields.midi} value={String(midi)} onDraft={onMidi} inputMode="numeric" emptyAs="0" />
          </fieldset>

          <div className={s.stats}>
            <CopyValue
              label={t.result.hz}
              value={hzText}
              unit="Hz"
              aria={fmt(t.copy.label, { label: t.result.hz, value: `${hzText} Hz` })}
              onCopy={() => copy(hzText)}
            />
            <CopyValue
              label={t.result.period}
              value={period}
              unit="ms"
              aria={fmt(t.copy.label, { label: t.result.period, value: `${period} ms` })}
              onCopy={() => copy(period)}
            />
            <CopyValue
              label={t.result.wavelength}
              value={wave.value}
              unit={wave.unit}
              aria={fmt(t.copy.label, { label: t.result.wavelength, value: `${wave.value} ${wave.unit}` })}
              onCopy={() => copy(wave.value)}
            />
          </div>
          <p className={s.small}>{t.result.wavelengthHint}</p>

          <Button variant="primary" size="lg" icon={playing ? 'stop' : 'play'} className={s.playBtn} onClick={() => void togglePlay()}>
            {playing ? t.play.stop : t.play.play}
          </Button>
          <Notice tone="caution">{t.play.caution}</Notice>
        </div>
      </div>

      <div className={s.tableBlock}>
        <button type="button" className={s.tableToggle} aria-expanded={tableOpen} aria-controls={tableId} onClick={() => setTableOpen((o) => !o)}>
          <Icon name="chevronDown" size={18} className={tableOpen ? s.chevOpen : s.chev} />
          {t.table.toggle}
        </button>
        <div id={tableId} hidden={!tableOpen} className={s.tableBody}>
          <FrequencyTable
            a4={a4}
            naming={naming}
            current={midi}
            label={fmt(t.table.label, { a4 })}
            octaveLabel={t.table.octave}
            cellLabel={(m, v) => fmt(t.copy.label, { label: noteNames(m, naming).join('/'), value: `${v} Hz` })}
            onCopy={copy}
          />
          <p className={s.small}>{t.table.hint}</p>
        </div>
      </div>

      {ui.keyboard && (
        <KeyboardDock label={t.keyboard.label} top={<p className={s.small}>{t.keyboard.hint}</p>}>
          <PianoKeyboard
            compact
            accumulated={new Set(midi >= PIANO_LOW && midi <= PIANO_HIGH ? [midi] : [])}
            held={new Set()}
            onToggle={(m) => setNote(m)}
            naming={naming}
            labels={{
              keyboard: t.keyboard.label,
              octaveDown: t.keyboard.octaveDown,
              octaveUp: t.keyboard.octaveUp,
              below: () => t.keyboard.below,
              above: () => t.keyboard.above,
              middleC: t.keyboard.middleC,
            }}
          />
        </KeyboardDock>
      )}

      <Toast toast={toast} onDone={clearToast} />
    </div>
  )
}
