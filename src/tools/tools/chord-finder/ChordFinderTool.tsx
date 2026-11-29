import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { requestAudio } from '../../../audio/safetyGate'
import { KeyboardDock } from '../../../components/keyboard/KeyboardDock'
import { PianoKeyboard } from '../../../components/keyboard/PianoKeyboard'
import { Button } from '../../../components/ui/Button'
import { IconMenu } from '../../../components/ui/IconMenu'
import { fmt, useStrings } from '../../../i18n'
import { useMidi } from '../../../lib/midi/useMidi'
import { NOTATION_FIELDS, updateNotation, useNotation, type NotationSettings } from '../../../lib/notation'
import { readJSON, writeJSON } from '../../../lib/storage'
import { parseNotes } from '../../../music/notation/parse'
import { midiOf, pitchText, type PitchName } from '../../../music/pitch'
import { Staff } from './components/Staff'
import { CandidateList, HistoryLine, KeyBar, MidiCompact, MidiPanel, NoteInput, SettingsPanel } from './components/Parts'
import { headline, intervalText, nameOf, romanOf, type LabelCtx } from './components/labels'
import { analyze, spellNotes, type Candidate, type InputNote } from './logic/detect'
import { pushHistory, chordKey, type HistoryEntry } from './logic/history'
import { tonicSpelling, type Key } from './logic/keys'
import { sanitizeChordSettings, type ChordSettings } from './logic/settings'
import { NOTES_PARAM, parseNotesParam } from './logic/url'
import { playNotes } from './sound'
import s from './ChordFinderTool.module.css'

const SETTINGS_KEY = 'chord-finder:settings'
const UI_KEY = 'chord-finder:ui'

function typingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || Boolean(target.closest('input, textarea, select, [role="dialog"]')))
}

export default function ChordFinderTool() {
  const strings = useStrings()
  const t = strings.chordFinder
  // 툴 전용 값(Key, 건반 소리, MIDI)은 여기 저장하고, 표기 관련 값은 사이트 공통 설정에서 읽는다
  const [local, setLocal] = useState<ChordSettings>(() => sanitizeChordSettings(readJSON<unknown>(SETTINGS_KEY, null)))
  const notationSettings = useNotation()
  // 화면 표시 설정 (코드 판별기 설정과 따로 저장)
  const [ui, setUi] = useState(() => ({ keyboard: readJSON<{ keyboard?: unknown }>(UI_KEY, {}).keyboard !== false }))
  useEffect(() => {
    writeJSON(UI_KEY, ui)
  }, [ui])
  const settings: ChordSettings = useMemo(() => ({ ...local, ...notationSettings }), [local, notationSettings])
  const [searchParams, setSearchParams] = useSearchParams()
  // 다른 툴(스케일·모드 찾기 등)에서 ?notes=로 넘겨준 음. 처음 한 번만 읽고 주소에서 지운다
  const [fromUrl] = useState(() => parseNotesParam(searchParams.get(NOTES_PARAM)))
  const [virtual, setVirtual] = useState<Map<number, PitchName | undefined>>(() => new Map(fromUrl?.map((n) => [n.midi, n.name]) ?? []))
  const [source, setSource] = useState<'virtual' | 'midi'>('virtual')
  const [history, setHistory] = useState<HistoryEntry[]>(() => (fromUrl?.length ? pushHistory([], fromUrl) : []))
  useEffect(() => {
    if (!searchParams.has(NOTES_PARAM)) return
    const next = new URLSearchParams(searchParams)
    next.delete(NOTES_PARAM)
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])
  const [selected, setSelected] = useState<{ id: string; for: string } | null>(null)

  useEffect(() => {
    writeJSON(SETTINGS_KEY, local)
  }, [local])
  const update = (patch: Partial<ChordSettings>) => {
    const shared: Partial<NotationSettings> = {}
    const own: Partial<ChordSettings> = {}
    for (const [k, v] of Object.entries(patch)) {
      if ((NOTATION_FIELDS as readonly string[]).includes(k)) Object.assign(shared, { [k]: v })
      else Object.assign(own, { [k]: v })
    }
    if (Object.keys(shared).length) updateNotation(shared)
    if (Object.keys(own).length) setLocal((p) => ({ ...p, ...own }))
  }

  const key: Key | null = useMemo(
    () => (settings.tonicPc === null ? null : { tonic: tonicSpelling(settings.tonicPc, settings.mode), mode: settings.mode }),
    [settings.tonicPc, settings.mode],
  )

  const record = (notes: readonly InputNote[]) => setHistory((h) => pushHistory(h, notes))

  const midi = useMidi({
    sustain: settings.sustain,
    deviceId: settings.midiDevice,
    onNoteOn: () => setSource('midi'),
    onRelease: (chord) => record(chord.map((m) => ({ midi: m }))),
  })

  const virtualNotes: InputNote[] = useMemo(
    () => [...virtual.entries()].sort((a, b) => a[0] - b[0]).map(([m, name]) => (name ? { midi: m, name } : { midi: m })),
    [virtual],
  )
  const notes: InputNote[] = useMemo(
    () => (source === 'midi' ? midi.chord.map((m) => ({ midi: m })) : virtualNotes),
    [source, midi.chord, virtualNotes],
  )

  const analysis = useMemo(() => analyze(notes, { key, notation: settings.notation }), [notes, key, settings.notation])
  const candidates: Candidate[] = analysis.kind === 'chord' || analysis.kind === 'interval' ? analysis.candidates : []
  const selectionKey = `${chordKey(notes)}|${key ? `${key.tonic.letter}${key.tonic.acc}${key.mode}` : '-'}|${settings.notation}`
  const chosen = (selected?.for === selectionKey && candidates.find((c) => c.id === selected.id)) || candidates[0] || null

  const style = settings.notation === 'classical' ? { ...settings.style, classical: true } : settings.style
  const ctx: LabelCtx = { t, key, notation: settings.notation, style, naming: settings.naming }
  const spelled = useMemo(() => {
    if (analysis.kind === 'single') return [analysis.note]
    if (analysis.kind === 'interval' && !chosen) return [analysis.low, analysis.high]
    return spellNotes(notes, chosen, key)
  }, [analysis, chosen, notes, key])

  const resetVirtual = () => {
    if (virtualNotes.length) record(virtualNotes)
    setVirtual(new Map())
    setSource('virtual')
  }

  const toggleKey = async (m: number) => {
    const next = new Map(source === 'virtual' ? virtual : new Map())
    const turningOn = !next.has(m)
    if (turningOn) next.set(m, undefined)
    else next.delete(m)
    setVirtual(next)
    setSource('virtual')
    if (turningOn && settings.keySound && (await requestAudio())) playNotes([m], 1.2)
  }

  const submitText = (text: string) => {
    if (text.trim() === autoText && notes.length) {
      record(notes)
      return []
    }
    const r = parseNotes(text, {
      naming: settings.naming,
      german: settings.german,
      movableDo: key && settings.movable ? key.tonic : null,
    })
    if (r.errors.length || r.notes.length === 0) return r.errors
    const next = new Map<number, PitchName | undefined>()
    for (const p of r.notes) if (!next.has(midiOf(p))) next.set(midiOf(p), { letter: p.letter, acc: p.acc })
    setVirtual(next)
    setSource('virtual')
    record([...next.entries()].map(([m, name]) => ({ midi: m, name })))
    return []
  }

  const listen = async () => {
    if (!notes.length) return
    if (await requestAudio()) playNotes(notes.map((n) => n.midi))
  }

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {})
  useEffect(() => {
    keyRef.current = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typingTarget(e.target)) return
      if (e.key === 'Backspace') {
        e.preventDefault()
        resetVirtual()
      } else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLAnchorElement)) {
        if (source === 'virtual' && virtualNotes.length) record(virtualNotes)
      }
    }
  })
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e)
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const accumulated = useMemo(() => new Set(source === 'virtual' ? virtual.keys() : []), [virtual, source])
  const held = useMemo(() => new Set(midi.sounding), [midi.sounding])
  const midiProps = {
    status: midi.status,
    devices: midi.devices,
    deviceId: settings.midiDevice,
    onConnect: midi.connect,
    onDevice: (midiDevice: string) => update({ midiDevice }),
  }
  const historyItems = history.map((h) => {
    const a = analyze(h.notes, { key, notation: settings.notation })
    const c = a.kind === 'chord' || a.kind === 'interval' ? (a.candidates[0] ?? null) : null
    return { id: h.id, label: headline(a, c, ctx, true) }
  })

  const unknown = analysis.kind === 'chord' && candidates.length === 0
  const symbol =
    analysis.kind === 'empty'
      ? ''
      : analysis.kind === 'single'
        ? pitchText(analysis.note, settings.naming)
        : analysis.kind === 'interval'
          ? chosen
            ? `${nameOf(chosen, ctx)} (${intervalText(analysis, t)})`
            : intervalText(analysis, t)
          : chosen
            ? nameOf(chosen, ctx)
            : '?'
  const roman = key && chosen ? romanOf(chosen, ctx) : null
  const autoText = spelled.map((p) => pitchText(p, settings.naming)).join(' ')
  const staffLabel = fmt(t.staff, { notes: spelled.map((p) => pitchText(p, settings.naming)).join(' ') || '-' })

  return (
    <div className={s.page}>
      <header className={s.head}>
        <h1 className={s.title}>{strings.tools['chord-finder'].name}</h1>
        <p className={s.intro}>{t.intro}</p>
      </header>

      <KeyBar
        settings={settings}
        onChange={update}
        menu={
          <IconMenu
            label={t.settings.title}
            items={[{ id: 'settings', icon: 'settings', label: t.settings.title, content: () => <SettingsPanel settings={settings} onChange={update} keyboard={ui.keyboard} onKeyboard={(keyboard) => setUi({ keyboard })} /> }]}
          />
        }
      />

      <p className="visually-hidden" aria-live="polite">
        {symbol && `${t.chordName}: ${symbol}`}
        {roman && `, ${t.analysis}: ${roman}`}
      </p>

      <Staff notes={spelled} keyCtx={key} symbol={symbol} roman={roman} emptyHint={t.empty} label={staffLabel} />

      <CandidateList
        key={selectionKey}
        candidates={candidates}
        selectedId={chosen?.id ?? null}
        onSelect={(id) => setSelected({ id, for: selectionKey })}
        ctx={ctx}
        emptyText={unknown ? t.unknown : t.candidatesEmpty}
      />

      <HistoryLine
        items={historyItems}
        onClear={() => setHistory([])}
        onLoad={(id) => {
          const h = history.find((x) => x.id === id)
          if (!h) return
          setVirtual(new Map(h.notes.map((n) => [n.midi, n.name])))
          setSource('virtual')
        }}
      />

      <section className={s.inputArea} aria-label={t.input.label}>
        <div className={s.actions}>
          <Button icon="replay" onClick={resetVirtual}>
            {t.keyboard.reset}
          </Button>
          <Button variant="primary" icon="play" onClick={() => void listen()} disabled={!notes.length}>
            {t.keyboard.play}
          </Button>
          <span className={s.small}>{t.keyboard.resetHint}</span>
        </div>
        <NoteInput german={settings.german} movable={Boolean(key && settings.movable)} autoText={autoText} onSubmit={submitText} />
      </section>

      {/* MIDI 연결은 아래 고정 건반 윗줄에 둔다. 건반을 껐을 때만 여기에 보인다 */}
      {!ui.keyboard && <MidiPanel {...midiProps} />}

      {ui.keyboard && (
        <KeyboardDock label={t.keyboard.label} aside={<MidiCompact {...midiProps} />}>
          <PianoKeyboard
            compact
            accumulated={accumulated}
            held={held}
            onToggle={(m) => void toggleKey(m)}
            naming={settings.naming}
            labels={{
              keyboard: t.keyboard.label,
              octaveDown: t.keyboard.octaveDown,
              octaveUp: t.keyboard.octaveUp,
              below: (n) => fmt(t.keyboard.below, { n }),
              above: (n) => fmt(t.keyboard.above, { n }),
              middleC: t.keyboard.middleC,
            }}
          />
        </KeyboardDock>
      )}
    </div>
  )
}
