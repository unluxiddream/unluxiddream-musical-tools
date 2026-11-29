import { useEffect, useId, useMemo, useReducer, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { Icon } from '../../../components/ui/Icon'
import { Notice } from '../../../components/ui/Notice'
import { fmt, useLang, useLangPath, useStrings } from '../../../i18n'
import { useNotation } from '../../../lib/notation'
import { useMidi } from '../../../lib/midi/useMidi'
import { parseNotes } from '../../../music/notation/parse'
import { defaultName, midiOf, nameText, pitchClass, type PitchName } from '../../../music/pitch'
import { MidiCompact, MidiPanel, NoteInput } from '../chord-finder/components/Parts'
import { tonicSpelling } from '../chord-finder/logic/keys'
import { ResultView, type PlayerState } from './components/ResultView'
import { KeyboardDock } from './components/Keyboard'
import { fullName } from './components/labels'
import { piano } from './components/useScalePlayer'
import { findScales, groupMatches, summarize, type Match, type MatchGroup } from './logic/find'
import { pcsOfMask } from './logic/formula'
import { inputReducer } from './logic/input'
import { FEW_NOTES } from './logic/rank'
import { autoTonic, enharmonics, placeScale, spellScale } from './logic/spell'
import type { ScaleFinderSettings } from './logic/settings'
import { tonicId } from './logic/tonics'
import { dictionaryQuery } from './logic/url'
import s from './ScaleFinderTool.module.css'

const TONIC_LABELS = ['C', 'C#/D♭', 'D', 'D#/E♭', 'E', 'F', 'F#/G♭', 'G', 'G#/A♭', 'A', 'A#/B♭', 'B']
const GROUPS_SHOWN = 8
const ITEMS_SHOWN = 12

function typingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || Boolean(target.closest('input, textarea, select, [role="dialog"]')))
}

const matchKey = (m: Match) => `${m.scale.id}:${m.tonicPc}`

export function FindMode({
  settings,
  patch,
  player,
  keySound,
  showKeyboard,
}: {
  settings: ScaleFinderSettings
  patch: (p: Partial<ScaleFinderSettings>) => void
  player: PlayerState
  keySound: boolean
  showKeyboard: boolean
}) {
  const strings = useStrings()
  const t = strings.scaleFinder
  const lang = useLang()
  const lp = useLangPath()
  const notation = useNotation()
  const tonicSelId = useId()
  const resultRef = useRef<HTMLDivElement>(null)
  const [events, dispatch] = useReducer(inputReducer, [])
  const [midiDevice, setMidiDevice] = useState('all')
  const input = useMemo(() => summarize(events), [events])
  const tonicPc = settings.findTonic
  const result = useMemo(() => findScales(input, tonicPc), [input, tonicPc])
  const groups = useMemo(() => (tonicPc === null ? groupMatches(result.exact, input) : null), [result.exact, input, tonicPc])
  const nearGroups = useMemo(() => (tonicPc === null ? groupMatches(result.near, input) : null), [result.near, input, tonicPc])

  const forKey = `${input.mask}|${tonicPc}`
  const [selected, setSelected] = useState<{ key: string; for: string } | null>(null)
  const all = [...result.exact, ...result.near]
  const first = groups ? groups[0]?.items[0] : result.exact[0]
  const chosen = (selected?.for === forKey && all.find((m) => matchKey(m) === selected.key)) || first || null

  const midi = useMidi({
    sustain: false,
    deviceId: midiDevice,
    onNoteOn: (n) => dispatch({ type: 'midi', midi: n }),
  })

  const tonicOf = (m: Match): PitchName => input.names.get(m.tonicPc) ?? autoTonic(m.scale, m.tonicPc)
  const chosenTonic = chosen ? tonicOf(chosen) : null
  const chosenNames = useMemo(
    () => (chosen ? spellScale(chosen.scale, input.names.get(chosen.tonicPc) ?? autoTonic(chosen.scale, chosen.tonicPc), input.names) : []),
    [chosen, input],
  )

  // 입력 음 표시: 입력한 철자 → 고른 스케일의 철자 → 기본 철자
  const shownName = (pc: number): PitchName => input.names.get(pc) ?? chosenNames.find((n) => pitchClass(n) === pc) ?? defaultName(pc)
  const autoText = input.pcs.map((pc) => nameText(shownName(pc))).join(' ')

  const toggleKey = (m: number) => {
    const turningOn = !events.some((e) => e.midi === m)
    dispatch({ type: 'toggle', midi: m })
    if (turningOn && keySound) piano.play([m], 1.2)
  }

  const submitText = (text: string) => {
    if (text.trim() === autoText && events.length) return []
    const movable = tonicPc !== null && notation.movable ? tonicSpelling(tonicPc, 'major') : null
    const r = parseNotes(text, { naming: notation.naming, german: notation.german, movableDo: movable })
    if (r.errors.length || r.notes.length === 0) return r.errors
    dispatch({ type: 'text', events: r.notes.map((p) => ({ midi: midiOf(p), name: { letter: p.letter, acc: p.acc } })) })
    return []
  }

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {})
  useEffect(() => {
    keyRef.current = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typingTarget(e.target)) return
      if (e.key === 'Backspace') {
        e.preventDefault()
        dispatch({ type: 'reset' })
      }
    }
  })
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e)
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const select = (m: Match) => {
    setSelected({ key: matchKey(m), for: forKey })
    // 좁은 화면에서는 고른 스케일이 목록 위에 있으므로, 화면 밖이면 그쪽으로 올라간다
    requestAnimationFrame(() => {
      const el = resultRef.current
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const inputSet = useMemo(() => new Set(input.pcs), [input.pcs])
  const accumulated = useMemo(() => new Set(events.map((e) => e.midi)), [events])
  const held = useMemo(() => new Set(midi.sounding), [midi.sounding])
  const midiProps = { status: midi.status, devices: midi.devices, deviceId: midiDevice, onConnect: midi.connect, onDevice: setMidiDevice }
  const placedMidis = useMemo(() => placeScale(chosenNames).map(midiOf), [chosenNames])
  const active = useMemo(() => new Set(player.active !== null && placedMidis[player.active] !== undefined ? [placedMidis[player.active]] : []), [player.active, placedMidis])
  const marks = useMemo(() => {
    const scalePcs = new Set(chosen ? pcsOfMask(chosen.mask).filter((pc) => !inputSet.has(pc)) : [])
    return { input: inputSet, scale: scalePcs, tonic: chosen ? chosen.tonicPc : tonicPc }
  }, [chosen, inputSet, tonicPc])

  const dictLink = (m: Match) => {
    const tn = tonicOf(m)
    const spelled = tonicId(tn) ? tn : (enharmonics(m.tonicPc).find((o) => tonicId(o)) ?? tn)
    return `${lp('/tools/scale-finder/dictionary')}${dictionaryQuery(spelled, m.scale.id) ?? ''}`
  }

  const chip = (m: Match, extra?: string) => (
    <li key={matchKey(m)}>
      <button
        type="button"
        className={s.chip}
        aria-pressed={chosen !== null && matchKey(m) === matchKey(chosen)}
        onClick={() => select(m)}
      >
        <span className={s.chipName}>{fullName(tonicOf(m), m.scale, lang)}</span>
        {extra && <span className={s.chipExtra}>{extra}</span>}
      </button>
    </li>
  )

  const groupHead = (g: { missing: number; outside: number[] }) => {
    const parts = [t.find.sameNotes]
    if (g.outside.length) parts.push(fmt(t.find.outside, { note: nameText(shownName(g.outside[0])) }))
    else parts.push(g.missing === 0 ? t.find.exact : fmt(t.find.missing, { n: g.missing }))
    return parts.join(' · ')
  }

  return (
    <div className={s.mode}>
      <div className={s.controls}>
        <div className={s.field}>
          <label htmlFor={tonicSelId} className={s.fieldLabel}>
            {t.find.tonic}
          </label>
          <select
            id={tonicSelId}
            className={s.select}
            value={tonicPc ?? ''}
            onChange={(e) => patch({ findTonic: e.target.value === '' ? null : Number(e.target.value) })}
          >
            <option value="">{t.find.tonicNone}</option>
            {TONIC_LABELS.map((name, pc) => (
              <option key={pc} value={pc}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={`${s.split} ${input.pcs.length ? s.splitTwo : ''}`}>
        <div ref={resultRef} className={s.sticky}>
          {chosen && chosenTonic ? (
            <ResultView
              scale={chosen.scale}
              tonic={chosenTonic}
              names={chosenNames}
              inputPcs={inputSet}
              action={
                <Link className={s.openLink} to={dictLink(chosen)}>
                  {t.find.openDictionary}
                  <Icon name="arrowRight" size={16} />
                </Link>
              }
              player={player}
              bpm={settings.bpm}
              repeat={settings.repeat}
              chordSize={settings.chordSize}
              onBpm={(bpm) => patch({ bpm })}
              onRepeat={(repeat) => patch({ repeat })}
              onChordSize={(chordSize) => patch({ chordSize })}
            />
          ) : (
            <p className={s.resultEmpty}>{input.pcs.length ? t.find.none : t.find.empty}</p>
          )}
        </div>

        {input.pcs.length > 0 && (
          <section className={s.results} aria-label={t.find.results}>
            <h2 className={s.sectionTitle}>{t.find.results}</h2>
            {input.pcs.length < FEW_NOTES && <Notice tone="info">{t.find.few}</Notice>}
            {result.exact.length === 0 ? (
              <p className={s.small}>{t.find.none}</p>
            ) : groups ? (
              <GroupList groups={groups} head={groupHead} chip={(m) => chip(m)} more={t.find.more} less={t.find.less} />
            ) : (
              <FlatList
                items={result.exact}
                chip={(m) => chip(m, m.missing === 0 ? t.find.exact : fmt(t.find.missing, { n: m.missing }))}
                more={t.find.more}
                less={t.find.less}
              />
            )}

            {result.near.length > 0 && (
              <Collapsible title={fmt(t.find.near, { n: result.near.length })}>
                <p className={s.small}>{t.find.nearHint}</p>
                {nearGroups ? (
                  <GroupList groups={nearGroups} head={groupHead} chip={(m) => chip(m)} more={t.find.more} less={t.find.less} />
                ) : (
                  <FlatList
                    items={result.near}
                    chip={(m) => chip(m, fmt(t.find.outside, { note: nameText(shownName(m.outside[0])) }))}
                    more={t.find.more}
                    less={t.find.less}
                  />
                )}
              </Collapsible>
            )}
          </section>
        )}
      </div>

      <section className={s.inputArea} aria-label={strings.chordFinder.input.label}>
        <div className={s.actions}>
          <Button icon="replay" onClick={() => dispatch({ type: 'reset' })} disabled={!events.length}>
            {strings.chordFinder.keyboard.reset}
          </Button>
          <span className={s.small}>{strings.chordFinder.keyboard.resetHint}</span>
        </div>
        <NoteInput
          german={notation.german}
          movable={tonicPc !== null && notation.movable}
          autoText={autoText}
          onSubmit={submitText}
          placeholder={t.find.placeholder}
          submitLabel={t.find.submit}
        />
        <p className={s.small}>{t.find.hint}</p>
        {/* MIDI 연결은 아래 고정 건반 윗줄에 둔다. 건반을 껐을 때만 여기에 보인다 */}
        {!showKeyboard && <MidiPanel {...midiProps} />}
      </section>

      {showKeyboard && (
        <KeyboardDock
          accumulated={accumulated}
          held={held}
          onToggle={toggleKey}
          marks={marks}
          active={active}
          aside={<MidiCompact {...midiProps} />}
          legend={[
            { kind: 'input', label: t.result.legend.input },
            { kind: 'scale', label: t.result.legend.scale },
            { kind: 'tonic', label: t.result.legend.tonic },
            { kind: 'playing', label: t.result.legend.playing },
          ]}
        />
      )}
    </div>
  )
}

function GroupList({
  groups,
  head,
  chip,
  more,
  less,
}: {
  groups: readonly MatchGroup[]
  head: (g: MatchGroup) => string
  chip: (m: Match) => React.ReactNode
  more: string
  less: string
}) {
  const [open, setOpen] = useState(false)
  const shown = open ? groups : groups.slice(0, GROUPS_SHOWN)
  return (
    <>
      <ol className={s.groupList}>
        {shown.map((g) => (
          <li key={g.mask} className={s.group}>
            <p className={s.groupHead}>{head(g)}</p>
            <ul className={s.chipList}>{g.items.map(chip)}</ul>
          </li>
        ))}
      </ol>
      {groups.length > GROUPS_SHOWN && (
        <button type="button" className={s.linkBtn} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? less : fmt(more, { n: groups.length - GROUPS_SHOWN })}
        </button>
      )}
    </>
  )
}

function FlatList({ items, chip, more, less }: { items: readonly Match[]; chip: (m: Match) => React.ReactNode; more: string; less: string }) {
  const [open, setOpen] = useState(false)
  const shown = open ? items : items.slice(0, ITEMS_SHOWN)
  return (
    <>
      <ul className={s.chipList}>{shown.map(chip)}</ul>
      {items.length > ITEMS_SHOWN && (
        <button type="button" className={s.linkBtn} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? less : fmt(more, { n: items.length - ITEMS_SHOWN })}
        </button>
      )}
    </>
  )
}

export function Collapsible({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className={s.collapsible}>
      <button type="button" className={s.toggle} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <Icon name="chevronDown" size={18} className={open ? s.chevOpen : s.chev} />
        {title}
      </button>
      <div id={id} hidden={!open} className={s.collapsibleBody}>
        {children}
      </div>
    </div>
  )
}
