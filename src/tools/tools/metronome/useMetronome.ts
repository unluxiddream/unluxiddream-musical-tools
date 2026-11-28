import { useState } from 'react'
import { dbToGain } from '../../../audio/gain'
import type { ClickLevel } from '../../../audio/scheduler/types'
import type { SoundId } from '../../../audio/sounds'
import { buildBasicBar } from './logic/bar'
import type { MetronomeSettings } from './logic/settings'
import { previewClick, useRhythmPlayer } from './useRhythmPlayer'

export { emptyStats, TOOL_ID, type TimingStats } from './useRhythmPlayer'

/** 화면에 그릴 재생 위치 */
export interface Position {
  /** 지금 박 (0부터). 정지 중이면 null */
  beat: number | null
  /** 재생 시작부터 몇 마디째 (1부터, 예비박 제외). 예비박 중이거나 정지 중이면 0 */
  bar: number
  /** 예비박 중이면 남은 박 수 (4, 3, 2, 1) */
  countLeft: number | null
}

export const IDLE: Position = { beat: null, bar: 0, countLeft: null }

/** 마디에 영향을 주는 설정 (볼륨, 깜빡임 등은 다시 계획하지 않는다) */
function barKey(s: MetronomeSettings): string {
  return JSON.stringify([s.quarterBpm, s.meter, s.unit, s.accents, s.sub, s.swing, s.sound])
}

function levelGain(s: MetronomeSettings, level: ClickLevel): number {
  const v = s.volume
  return dbToGain({ strong: v.strong, medium: v.medium, weak: v.weak, sub: v.sub }[level])
}

interface Options {
  /** 박이 바뀔 때 (깜빡임용) */
  onBeat?: (info: { cut: number; countIn: boolean }) => void
  /** 개발 모드에서만 넘긴다 */
  debug?: boolean
}

/** 일반 메트로놈 재생 (같은 마디를 반복하는 공급자) */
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

/** 미리 듣기 (일반 모드 볼륨으로) */
export function previewSound(id: SoundId, settings: MetronomeSettings): Promise<void> {
  return previewClick(id, {
    masterVolume: settings.volume.master,
    strongGain: levelGain(settings, 'strong'),
    weakGain: levelGain(settings, 'weak'),
  })
}
