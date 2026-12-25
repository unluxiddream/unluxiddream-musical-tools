import { useCallback, useEffect, useRef } from 'react'
import { getAudioContext } from '../../../../audio/engine'
import { dbToGain } from '../../../../audio/gain'
import type { BarInfo, Click } from '../../../../audio/scheduler/types'
import { outputLatency, useRhythmPlayer } from '../../metronome/useRhythmPlayer'
import { barSeconds, type Meter } from '../logic/search'

export interface PreviewInput {
  bpm: number
  /** 시작점 이동 (초) */
  offset: number
  meter: Meter
  /** 음악 시작점 기준 히트 시각 (초) */
  hits: readonly number[]
}

const GAIN = { strong: dbToGain(-4), weak: dbToGain(-10), hit: dbToGain(-3) }

/**
 * 박 격자 위의 마디 하나. 박은 우드블록, 그 마디에 든 히트는 삐 소리.
 * fromBeat를 주면 그 박부터 마디 끝까지만 만든다 (마디 중간에서 시작할 때)
 * meta.start는 이 조각이 시작하는 시각 (음악 시작점 기준 초)
 */
export function buildPreviewBar(input: PreviewInput, bar: number, fromBeat = 0): BarInfo | null {
  const { bpm, offset, meter, hits } = input
  const barSec = barSeconds(bpm, meter)
  const beatSec = barSec / meter.num
  const barStart = offset + bar * barSec
  const last = hits.length ? Math.max(...hits) : barStart
  if (barStart > last + barSec) return null
  const skip = fromBeat * beatSec
  const start = barStart + skip
  const duration = barSec - skip
  const clicks: Click[] = []
  const cuts: number[] = []
  for (let b = fromBeat; b < meter.num; b++) {
    const at = b * beatSec - skip
    cuts.push(at)
    clicks.push({ at, level: b === 0 ? 'strong' : 'weak', layer: 0, sound: 'woodblock', pan: 0, beat: b })
  }
  for (const t of hits) {
    const at = t - start
    if (at >= 0 && at < duration) clicks.push({ at, level: 'strong', layer: 1, sound: 'beep', pan: 0 })
  }
  clicks.sort((a, b) => a.at - b.at)
  return { duration, clicks, cuts, beats: meter.num - fromBeat, meta: { bar, start } }
}

/** 박 번호(음악 시작점 = 0)를 마디와 마디 안 박으로. 둘 다 0부터 */
export function splitBeat(beat: number, num: number) {
  const bar = Math.floor(beat / num)
  return { bar, beat: beat - bar * num }
}

interface Anchor {
  /** 마지막 박이 울린 시각 (오디오 시계, 초) */
  at: number
  /** 그 박의 시각 (음악 시작점 기준 초) */
  t: number
  /** 다음 박까지 (초). 이보다 앞서 나가지 않게 막는다 */
  max: number
}

/**
 * 고른 템포로 박과 히트를 들려준다.
 * playheadAt()은 지금 재생 위치 (음악 시작점 기준 초). 박마다 맞춰 두고 그 사이는 오디오 시계로 채워 부드럽게 움직인다
 */
export function usePreview(input: PreviewInput | null) {
  const first = useRef({ bar: 0, beat: 0 })
  const anchor = useRef<Anchor | null>(null)
  const stopRef = useRef<() => void>(() => {})

  const player = useRhythmPlayer({
    buildBar: (i) => {
      if (!input) return null
      const f = first.current
      return i === 0 ? buildPreviewBar(input, f.bar, f.beat) : buildPreviewBar(input, f.bar + i)
    },
    barKey: input ? JSON.stringify(input) : '',
    masterVolume: 0.8,
    countIn: false,
    gainFor: (c) => (c.layer === 1 ? GAIN.hit : c.level === 'strong' ? GAIN.strong : GAIN.weak),
    sounds: ['woodblock', 'beep'],
    onStop: () => {
      anchor.current = null
    },
    onEvent: (e) => {
      if (e.kind === 'end') {
        stopRef.current()
        return
      }
      if (e.kind !== 'cut' || !input) return
      const start = Number(e.bar.meta?.start ?? 0)
      // e.cut은 박 번호. 초는 cuts에서 찾는다
      const at = e.bar.cuts[e.cut] ?? 0
      const next = e.bar.cuts[e.cut + 1] ?? e.bar.duration
      anchor.current = { at: e.time, t: start + at, max: next - at }
    },
  })
  useEffect(() => {
    stopRef.current = player.stop
  }, [player.stop])

  /** beat번째 박(음악 시작점 = 0)부터 재생. 이미 재생 중이면 그 자리로 옮겨 계속 */
  const playFromBeat = (beat: number) => {
    if (!input) return
    player.stop()
    first.current = splitBeat(beat, input.meter.num)
    void player.start()
  }
  /** fromBar 마디 첫 박부터 재생 */
  const playFrom = (fromBar: number) => playFromBeat(fromBar * (input?.meter.num ?? 1))

  const playheadAt = useCallback((): number | null => {
    const a = anchor.current
    const ctx = getAudioContext()
    if (!a || !ctx) return null
    const heard = ctx.currentTime - outputLatency(ctx)
    return a.t + Math.min(Math.max(heard - a.at, 0), a.max)
  }, [])

  return { playing: player.playing, playheadAt, playFrom, playFromBeat, stop: player.stop }
}
