import { useState } from 'react'
import { dbToGain } from '../../../audio/gain'
import type { ClickLevel } from '../../../audio/scheduler/types'
import type { SoundId } from '../../../audio/sounds'
import { buildBasicBar } from './logic/bar'
import type { MetronomeSettings } from './logic/settings'
import { previewClick, useRhythmPlayer } from './useRhythmPlayer'

export { emptyStats, TOOL_ID, type TimingStats } from './useRhythmPlayer'

export interface Position {
  beat: number | null
  bar: number
  countLeft: number | null
}

export const IDLE: Position = { beat: null, bar: 0, countLeft: null }

function barKey(s: MetronomeSettings): string {
  return JSON.stringify([s.quarterBpm, s.meter, s.unit, s.accents, s.sub, s.swing, s.sound])
}

function levelGain(s: MetronomeSettings, level: ClickLevel): number {
  const v = s.volume
  return dbToGain({ strong: v.strong, medium: v.medium, weak: v.weak, sub: v.sub }[level])
}

interface Options {
  onBeat?: (info: { cut: number; countIn: boolean }) => void
  debug?: boolean
}

export function useMetronome(settings: MetronomeSettings, opts: Options = {}) {
  const [pos, setPos] = useState<Position>(IDLE)
  const player = useRhythmPlayer({
    buildBar: (_i, countIn) => ({ ...buildBasicBar(settings), meta: { countIn } }),
    barKey: barKey(settings),
    masterVolume: settings.volume.master,
    countIn: settings.countIn,
    gainFor: (c) => levelGain(settings, c.level),
    sounds: [settings.sound],
    debug: opts.debug,
    onStop: () => setPos(IDLE),
    onEvent: (e, countInOn) => {
      if (e.kind !== 'cut') return
      const countIn = Boolean(e.bar.meta?.countIn)
      setPos({
        beat: e.cut,
        bar: countIn ? 0 : e.barIndex - (countInOn ? 1 : 0) + 1,
        countLeft: countIn ? e.bar.beats - e.cut : null,
      })
      opts.onBeat?.({ cut: e.cut, countIn })
    },
  })
  return { ...player, pos }
}

export function previewSound(id: SoundId, settings: MetronomeSettings): Promise<void> {
  return previewClick(id, {
    masterVolume: settings.volume.master,
    strongGain: levelGain(settings, 'strong'),
    weakGain: levelGain(settings, 'weak'),
  })
}
