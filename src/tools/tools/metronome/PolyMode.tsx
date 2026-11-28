import { Suspense, useEffect, useState } from 'react'
import { dbToGain } from '../../../audio/gain'
import { fmt, useStrings } from '../../../i18n'
import { readJSON, writeJSON } from '../../../lib/storage'
import { FlashOverlay, MessageLine, Transport } from './common'
import { DisplayPanel, ShortcutsPanel, VolumePanel } from './components/Panels'
import { LayerPanel, RatioPanel } from './components/PolyPanels'
import { PolyBeatRows } from './components/PolyBeatRows'
import { PresetPanel } from './components/PresetPanel'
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
  buildPolyBar,
  layerAudible,
  POLY_IDLE,
  polyClickDb,
  sanitizePoly,
  setPolyMeter,
  setPolyReference,
  setPolySpan,
  setPolyTempo,
  setRatio,
  swapRatio,
  updateLayer,
  type PolyChange,
  type PolyPosition,
  type PolySettings,
} from './logic/poly'
import { sanitizeSettings } from './logic/settings'
import { displayTempo, TEMPO_MAX, TEMPO_MIN } from './logic/tempo'
import { previewClick, useRhythmPlayer } from './useRhythmPlayer'
import s from './MetronomeTool.module.css'

const POLY_KEY = 'metronome:poly'
const PRESETS_KEY = 'metronome:poly:presets'

/** 마디에 영향을 주는 설정 (볼륨, 솔로, 뮤트는 예약하는 순간에 반영하므로 넣지 않는다) */
function barKey(p: PolySettings): string {
  return JSON.stringify([p.quarterBpm, p.ref, p.span, p.meter, p.layers.map((l) => [l.count, l.sound, l.pan])])
}

/** 저장된 폴리리듬 설정 + 일반 모드와 공유하는 템포, 기준 음표 */
function loadPoly(): PolySettings {
  const basic = sanitizeSettings(readJSON<unknown>(SETTINGS_KEY, null))
  const raw = readJSON<Record<string, unknown> | null>(POLY_KEY, null) ?? {}
  return sanitizePoly({ ...raw, quarterBpm: basic.quarterBpm, ref: basic.ref })
}

export default function PolyMode() {
  const strings = useStrings()
  const t = strings.metronome
  const [settings, setSettings] = useState<PolySettings>(loadPoly)
  const [pos, setPos] = useState<PolyPosition>(POLY_IDLE)
  const [gridOpen, setGridOpen] = useGridOpen()
  const { message, say } = useMessage()
  const reducedMotion = useReducedMotion()
  const { ref: flashRef, flash } = useFlash(settings.flash, reducedMotion)

  // 자동 저장. 템포와 기준 음표는 일반 모드 설정에도 써 넣는다 (두 모드가 공유)
  useEffect(() => {
    writeJSON(POLY_KEY, settings)
  }, [settings])
  useEffect(() => {
    const basic = sanitizeSettings(readJSON<unknown>(SETTINGS_KEY, null))
    writeJSON(SETTINGS_KEY, { ...basic, quarterBpm: settings.quarterBpm, ref: settings.ref })
  }, [settings.quarterBpm, settings.ref])

  const player = useRhythmPlayer({
    buildBar: (_i, countIn) => buildPolyBar(settings, countIn),
    barKey: barKey(settings),
    masterVolume: settings.volume.master,
    countIn: settings.countIn,
    gainFor: (c) => {
      const layer = settings.layers[c.layer]
      if (!layer || !layerAudible(settings.layers, c.layer)) return 0
      return dbToGain(polyClickDb(settings.volume, c.level, layer))
    },
    sounds: settings.layers.map((l) => l.sound),
    debug: import.meta.env.DEV,
    onStop: () => setPos(POLY_IDLE),
    onEvent: (e, countInOn) => {
      if (e.kind === 'click') {
        const layer = e.click.layer as 0 | 1
        setPos((p) => {
          const beats: [number | null, number | null] = [p.beats[0], p.beats[1]]
          beats[layer] = e.click.beat ?? null
          return { ...p, beats }
        })
      } else if (e.kind === 'cut') {
        const countIn = Boolean(e.bar.meta?.countIn)
        setPos((p) => ({
          beats: countIn ? [p.beats[0], null] : p.beats,
          cycle: countIn ? 0 : e.barIndex - (countInOn ? 1 : 0) + 1,
          countLeft: countIn ? e.bar.beats - e.cut : null,
        }))
        flash(e.cut)
      }
    },
  })

  const apply = (c: PolyChange) => {
    setSettings(c.settings)
    for (const n of c.notices) {
      say(
        n.kind === 'clamped'
          ? fmt(t.tempo.clamped, { min: TEMPO_MIN, max: TEMPO_MAX, value: n.value })
          : fmt(t.poly.maxTempo, { value: n.value }),
      )
    }
  }

  const shown = displayTempo(settings.quarterBpm, settings.ref)
  const tempo = (v: number) => apply(setPolyTempo(settings, v))
  const { onTap, onScale } = useTempoActions(shown, tempo, say)
  useShortcuts({ toggle: player.toggle, step: (d) => tempo(shown + d), tap: onTap })

  const preview = (layer: 0 | 1) => (id: PolySettings['layers'][number]['sound']) => {
    const l = settings.layers[layer]
    void previewClick(id, {
      masterVolume: settings.volume.master,
      strongGain: dbToGain(polyClickDb(settings.volume, 'strong', l)),
      weakGain: dbToGain(polyClickDb(settings.volume, 'weak', l)),
      pan: l.pan / 100,
    })
  }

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
            content: () => (
              <VolumePanel
                value={settings.volume}
                levels={['strong', 'weak']}
                onChange={(volume) => setSettings({ ...settings, volume })}
              />
            ),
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
                sanitize={sanitizePoly}
                settings={settings}
                onLoad={(p) => setSettings(sanitizePoly(p))}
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
          <PolyBeatRows settings={settings} pos={pos} />
          <TempoGrid open={gridOpen} onToggle={() => setGridOpen((o) => !o)} shown={shown} onPick={tempo} />
        </div>

        <div className={s.panels}>
          <RatioPanel
            settings={settings}
            onRatio={(a, b) => setSettings(setRatio(settings, a, b))}
            onSwap={() => setSettings(swapRatio(settings))}
            onSpan={(span) => apply(setPolySpan(settings, span))}
            onMeter={(m) => apply(setPolyMeter(settings, m))}
            onReference={(r) => apply(setPolyReference(settings, r))}
          />
          {([0, 1] as const).map((i) => (
            <LayerPanel
              key={i}
              name={i === 0 ? 'A' : 'B'}
              layer={settings.layers[i]}
              onChange={(patch) => setSettings(updateLayer(settings, i, patch))}
              onPreview={preview(i)}
            />
          ))}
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
