import { Suspense, useEffect, useRef, useState } from 'react'
import { dbToGain } from '../../../audio/gain'
import type { ClickLevel } from '../../../audio/scheduler/types'
import { fmt, useStrings } from '../../../i18n'
import { readJSON, writeJSON } from '../../../lib/storage'
import { FlashOverlay, MessageLine, Transport } from './common'
import { BeatRow } from './components/BeatRow'
import { DisplayPanel, ReferenceField, Section, ShortcutsPanel, SoundPanel, VolumePanel } from './components/Panels'
import { PresetPanel } from './components/PresetPanel'
import { BlockEditor, BlockList, SequenceSubPanel, SequenceText } from './components/SequencePanels'
import { TempoControl } from './components/TempoControl'
import { TempoGrid } from './components/TempoGrid'
import { Toolbar } from './components/Toolbar'
import {
  SETTINGS_KEY,
  TimingDebug,
  useFlash,
  useGridOpen,
  useMessage,
  useReducedMotion,
  useShortcuts,
  useTempoActions,
} from './hooks'
import {
  addBlock,
  blockAccents,
  duplicateBlock,
  makeBlock,
  removeBlock,
  sanitizeSequence,
  sequenceBarAt,
  serializeSequence,
  setSequenceReference,
  stripIds,
  updateBlock,
  type Block,
  type SequenceSettings,
} from './logic/sequence'
import { sanitizeSettings } from './logic/settings'
import { displayTempo, setDisplayTempo, TEMPO_MAX, TEMPO_MIN } from './logic/tempo'
import { previewClick, useRhythmPlayer } from './useRhythmPlayer'
import type { Position } from './useMetronome'
import s from './MetronomeTool.module.css'

const SEQ_KEY = 'metronome:sequence'
const PRESETS_KEY = 'metronome:sequence:presets'

/** 재생 위치: 박, 블록, 블록 안 마디 */
interface SeqPosition extends Position {
  block: number
  barInBlock: number
}

const IDLE: SeqPosition = { beat: null, bar: 0, countLeft: null, block: 0, barInBlock: 0 }

/** 마디에 영향을 주는 설정 (볼륨, 깜빡임, 카운트인은 다시 계획하지 않는다) */
function barKey(q: SequenceSettings): string {
  return JSON.stringify([q.quarterBpm, q.ref, q.blocks, q.repeat, q.unit, q.sub, q.swing, q.sound])
}

/** 저장된 시퀀스 + 다른 모드와 공유하는 템포, 기준 음표 */
function loadSequence(): SequenceSettings {
  const basic = sanitizeSettings(readJSON<unknown>(SETTINGS_KEY, null))
  const raw = readJSON<Record<string, unknown> | null>(SEQ_KEY, null) ?? {}
  return sanitizeSequence({ ...raw, quarterBpm: basic.quarterBpm, ref: basic.ref })
}

function levelGain(q: SequenceSettings, level: ClickLevel): number {
  const v = q.volume
  return dbToGain({ strong: v.strong, medium: v.medium, weak: v.weak, sub: v.sub }[level])
}

export default function SequenceMode() {
  const strings = useStrings()
  const t = strings.metronome
  const [settings, setSettings] = useState<SequenceSettings>(loadSequence)
  const [selectedId, setSelectedId] = useState(() => settings.blocks[0].id)
  const [undo, setUndo] = useState<Block[] | null>(null)
  const [pos, setPos] = useState<SeqPosition>(IDLE)
  const [gridOpen, setGridOpen] = useGridOpen()
  const { message, say } = useMessage()
  const reducedMotion = useReducedMotion()
  const { ref: flashRef, flash } = useFlash(settings.flash, reducedMotion)
  const stopRef = useRef<() => void>(() => {})

  // 자동 저장 (화면 식별자는 빼고). 템포와 기준 음표는 일반 모드 설정에도 써 넣는다 (모드 공유)
  useEffect(() => {
    writeJSON(SEQ_KEY, stripIds(settings))
  }, [settings])
  useEffect(() => {
    const basic = sanitizeSettings(readJSON<unknown>(SETTINGS_KEY, null))
    writeJSON(SETTINGS_KEY, { ...basic, quarterBpm: settings.quarterBpm, ref: settings.ref })
  }, [settings.quarterBpm, settings.ref])

  const player = useRhythmPlayer({
    buildBar: (index, _countIn, countInOn) => sequenceBarAt(settings, index, countInOn),
    barKey: barKey(settings),
    masterVolume: settings.volume.master,
    countIn: settings.countIn,
    gainFor: (c) => levelGain(settings, c.level),
    sounds: [settings.sound],
    debug: import.meta.env.DEV,
    onStop: () => setPos(IDLE),
    onEvent: (e, countInOn) => {
      if (e.kind === 'end') {
        // 반복이 꺼져 있을 때 시퀀스가 끝나면 자동으로 멈춘다
        stopRef.current()
        say(t.sequence.ended)
        return
      }
      if (e.kind !== 'cut') return
      const meta = e.bar.meta ?? {}
      const countIn = Boolean(meta.countIn)
      setPos({
        beat: e.cut,
        bar: countIn ? 0 : e.barIndex - (countInOn ? 1 : 0) + 1,
        countLeft: countIn ? e.bar.beats - e.cut : null,
        block: Number(meta.block ?? 0),
        barInBlock: Number(meta.bar ?? 0),
      })
      flash(e.cut)
    },
  })
  useEffect(() => {
    stopRef.current = player.stop
  })

  /** 블록 편집. 텍스트 되돌리기는 다른 편집을 하면 사라진다 */
  const setBlocks = (blocks: Block[], keepUndo = false) => {
    setSettings((q) => ({ ...q, blocks }))
    if (!keepUndo) setUndo(null)
    if (!blocks.some((b) => b.id === selectedId)) setSelectedId(blocks[0].id)
  }

  const clampedMsg = (value: number) => say(fmt(t.tempo.clamped, { min: TEMPO_MIN, max: TEMPO_MAX, value }))
  const shown = displayTempo(settings.quarterBpm, settings.ref)
  const tempo = (v: number) => {
    const r = setDisplayTempo(v, settings.ref)
    setSettings({ ...settings, quarterBpm: r.quarterBpm })
    if (r.clamped) clampedMsg(r.display)
  }
  const { onTap, onScale } = useTempoActions(shown, tempo, say)
  useShortcuts({ toggle: player.toggle, step: (d) => tempo(shown + d), tap: onTap })

  const playing = player.playing && pos.beat !== null
  const shownIndex = playing ? pos.block : Math.max(0, settings.blocks.findIndex((b) => b.id === selectedId))
  const shownBlock = settings.blocks[shownIndex] ?? settings.blocks[0]
  const selectedIndex = Math.max(0, settings.blocks.findIndex((b) => b.id === selectedId))
  const selected = settings.blocks[selectedIndex]
  const counterText = fmt(t.sequence.counter, {
    block: pos.block + 1,
    blocks: settings.blocks.length,
    bar: pos.barInBlock + 1,
    bars: shownBlock.bars,
  })

  return (
    <>
      <FlashOverlay flashRef={flashRef} />
      <Toolbar
        label={t.toolbar}
        items={[
          {
            id: 'volume',
            icon: 'volume',
            label: t.volume.title,
            content: () => <VolumePanel value={settings.volume} onChange={(volume) => setSettings({ ...settings, volume })} />,
          },
          {
            id: 'display',
            icon: 'display',
            label: t.display.title,
            content: () => (
              <DisplayPanel
                flash={settings.flash}
                countIn={settings.countIn}
                reducedMotion={reducedMotion}
                onFlash={(f) => setSettings({ ...settings, flash: f })}
                onCountIn={(countIn) => setSettings({ ...settings, countIn })}
              />
            ),
          },
          {
            id: 'presets',
            icon: 'bookmark',
            label: t.presets.title,
            content: () => (
              <PresetPanel
                storageKey={PRESETS_KEY}
                sanitize={(v) => stripIds(sanitizeSequence(v))}
                settings={stripIds(settings)}
                onLoad={(p) => {
                  const next = sanitizeSequence(p)
                  setSettings(next)
                  setSelectedId(next.blocks[0].id)
                  setUndo(null)
                }}
                onMessage={say}
              />
            ),
          },
          { id: 'shortcuts', icon: 'keyboard', label: t.shortcuts.title, content: () => <ShortcutsPanel /> },
        ]}
      />
      <div className={s.layout}>
        <div className={s.main}>
          <TempoControl shown={shown} ref_={settings.ref} onTempo={tempo} onInvalid={() => say(t.tempo.invalid)} />
          <Transport playing={player.playing} onToggle={player.toggle} onScale={onScale} onTap={onTap} />
          <MessageLine message={message} />
          <BeatRow accents={blockAccents(shownBlock, settings.unit)} pos={pos} counterText={counterText} />
          <TempoGrid open={gridOpen} onToggle={() => setGridOpen((o) => !o)} shown={shown} onPick={tempo} />
        </div>

        <div className={s.panels}>
          <BlockList
            settings={settings}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onBlocks={(blocks) => setBlocks(blocks)}
            onAdd={() => {
              const b = makeBlock({ num: 4, den: 4 })
              setBlocks(addBlock(settings.blocks, b))
              setSelectedId(b.id)
            }}
            onDuplicate={(id) => setBlocks(duplicateBlock(settings.blocks, id))}
            onRemove={(id) => setBlocks(removeBlock(settings.blocks, id))}
            onRepeat={(repeat) => setSettings({ ...settings, repeat })}
            current={playing && pos.countLeft === null ? { block: pos.block, bar: pos.barInBlock } : null}
          />
          {selected && (
            <BlockEditor
              key={`${selected.id}|${selected.meter.num}/${selected.meter.den}|${settings.unit}|${settings.ref}|${selected.quarterBpm !== null}`}
              block={selected}
              index={selectedIndex}
              unit={settings.unit}
              ref_={settings.ref}
              globalQuarterBpm={settings.quarterBpm}
              onChange={(patch) => setBlocks(updateBlock(settings.blocks, selected.id, patch))}
            />
          )}
          <SequenceText
            key={`${serializeSequence(settings.blocks, settings.ref)}|${undo ? 1 : 0}`}
            blocks={settings.blocks}
            ref_={settings.ref}
            canUndo={undo !== null}
            onApply={(blocks) => {
              setUndo(settings.blocks)
              setBlocks(blocks, true)
              setSelectedId(blocks[0].id)
              say(t.sequence.applied)
            }}
            onUndo={() => {
              if (!undo) return
              setBlocks(undo)
              setSelectedId(undo[0].id)
              say(t.sequence.undone)
            }}
          />
          <SequenceSubPanel
            settings={settings}
            onUnit={(unit) => setSettings({ ...settings, unit })}
            onSub={(sub) => setSettings({ ...settings, sub })}
            onSwing={(swing) => setSettings({ ...settings, swing })}
          />
          <SoundPanel
            value={settings.sound}
            onChange={(sound) => setSettings({ ...settings, sound })}
            onPreview={(id) =>
              void previewClick(id, {
                masterVolume: settings.volume.master,
                strongGain: levelGain(settings, 'strong'),
                weakGain: levelGain(settings, 'weak'),
              })
            }
          />
          <Section title={t.meter.reference}>
            <ReferenceField
              value={settings.ref}
              onChange={(r) => {
                const res = setSequenceReference(settings, r)
                setSettings(res.settings)
                if (res.clamped !== null) clampedMsg(res.clamped)
              }}
              hint={t.sequence.referenceHint}
            />
          </Section>
        </div>
      </div>

      {TimingDebug && (
        <Suspense fallback={null}>
          <TimingDebug stats={player.stats} playing={player.playing} />
        </Suspense>
      )}
    </>
  )
}
