import { Suspense, useEffect, useState } from 'react'
import { IconMenu } from '../../../components/ui/IconMenu'
import { fmt, useStrings } from '../../../i18n'
import { readJSON, writeJSON } from '../../../lib/storage'
import { FlashOverlay, MessageLine, Transport } from './common'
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
import { BeatRow } from './components/BeatRow'
import {
  AccentPanel,
  DisplayPanel,
  MeterPanel,
  ShortcutsPanel,
  SoundPanel,
  SubdivisionPanel,
  VolumePanel,
} from './components/Panels'
import { PresetPanel } from './components/PresetPanel'
import { TempoControl } from './components/TempoControl'
import { TempoGrid } from './components/TempoGrid'
import { clampSwing } from './logic/bar'
import {
  applyGroups,
  cycleAccent,
  sanitizeSettings,
  setMeter,
  setReference,
  setSub,
  setTempo,
  setUnit,
  shownTempo,
  type Change,
  type MetronomeSettings,
} from './logic/settings'
import { TEMPO_MAX, TEMPO_MIN } from './logic/tempo'
import { previewSound, useMetronome } from './useMetronome'
import s from './MetronomeTool.module.css'

const PRESETS_KEY = 'metronome:presets'

export default function BasicMode() {
  const strings = useStrings()
  const t = strings.metronome
  const [settings, setSettings] = useState<MetronomeSettings>(() => sanitizeSettings(readJSON<unknown>(SETTINGS_KEY, null)))
  const [gridOpen, setGridOpen] = useGridOpen()
  const { message, say } = useMessage()
  const reducedMotion = useReducedMotion()
  const { ref: flashRef, flash } = useFlash(settings.flash, reducedMotion)

  useEffect(() => {
    writeJSON(SETTINGS_KEY, settings)
  }, [settings])

  const metro = useMetronome(settings, { debug: import.meta.env.DEV, onBeat: ({ cut }) => flash(cut) })

  const apply = (c: Change) => {
    setSettings(c.settings)
    for (const n of c.notices) {
      say(n.kind === 'clamped' ? fmt(t.tempo.clamped, { min: TEMPO_MIN, max: TEMPO_MAX, value: n.value }) : t.sub.off)
    }
  }

  const shown = shownTempo(settings)
  const tempo = (v: number) => apply(setTempo(settings, v))
  const { onTap, onScale } = useTempoActions(shown, tempo, say)
  useShortcuts({ toggle: metro.toggle, step: (d) => tempo(shown + d), tap: onTap })

  return (
    <>
      <FlashOverlay flashRef={flashRef} />
      <IconMenu
        className={s.toolbar}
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
                sanitize={sanitizeSettings}
                settings={settings}
                onLoad={(p) => setSettings(sanitizeSettings(p))}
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
          <Transport playing={metro.playing} onToggle={metro.toggle} onScale={onScale} onTap={onTap} />
          <MessageLine message={message} />
          <BeatRow accents={settings.accents} pos={metro.pos} onCycle={(i) => setSettings(cycleAccent(settings, i))} />
          <TempoGrid open={gridOpen} onToggle={() => setGridOpen((o) => !o)} shown={shown} onPick={tempo} />
        </div>

        <div className={s.panels}>
          <MeterPanel
            settings={settings}
            onMeter={(m) => apply(setMeter(settings, m))}
            onUnit={(u) => apply(setUnit(settings, u))}
            onReference={(r) => apply(setReference(settings, r))}
          />
          <AccentPanel
            key={`${settings.meter.num}/${settings.meter.den}/${settings.unit}`}
            settings={settings}
            onGroups={(g, id) => setSettings(applyGroups(settings, g, id))}
          />
          <SubdivisionPanel
            settings={settings}
            onSub={(sub) => setSettings(setSub(settings, sub))}
            onSwing={(v) => setSettings({ ...settings, swing: clampSwing(v) })}
          />
          <SoundPanel
            value={settings.sound}
            onChange={(sound) => setSettings({ ...settings, sound })}
            onPreview={(id) => void previewSound(id, settings)}
          />
        </div>
      </div>

      {TimingDebug && (
        <Suspense fallback={null}>
          <TimingDebug stats={metro.stats} playing={metro.playing} />
        </Suspense>
      )}
    </>
  )
}
