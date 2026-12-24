import { normGain } from '../../loudness-diff/audio/headroom'
import type { PreparedSource } from '../../loudness-diff/audio/source'
import type { Side } from '../../loudness-diff/logic/questions'
import { compensationGain, type Bell } from '../logic/eq'

/** A/D 전환 램프. 클릭 소리가 나지 않을 만큼만 짧게 */
export const SWITCH_RAMP_SEC = 0.01

export interface EqPlayer {
  /** 새 문제의 EQ를 넣고 A(원본)로 돌린다. 재생 중이면 끊지 않고 이어진다 */
  load(bell: Bell, when?: number): void
  /** A/D 전환. 소스는 계속 재생되고 두 길의 게인만 바뀐다 */
  setSide(side: Side, when?: number): void
  play(when?: number): void
  stop(when?: number): void
  readonly side: Side
  readonly playing: boolean
  dispose(): void
}

/**
 * 핑크노이즈 하나를 계속 재생하면서 원본(A)과 EQ 적용(D)을 오가는 재생기.
 *
 *   버퍼(루프) → 정규화 ─┬─────────────────────── A 게인 ─┬→ 재생/정지 페이드 → destination
 *                        └→ 피킹 EQ → 음량 보정 → D 게인 ─┘
 *
 * 음량 보정: D의 평균 음량(RMS)을 원본과 같게 맞춘다. 더 커진 쪽이 아니라 달라진 대역을 듣게 하려는 것.
 * when을 받는 것은 OfflineAudioContext 테스트에서 시각을 정해 두려는 것. 화면에서는 생략한다.
 */
export function createEqPlayer(opts: {
  ctx: BaseAudioContext
  destination: AudioNode
  source: PreparedSource
  fade: number
  /** 재생 시작 위치 (초). 없으면 무작위 */
  offset?: number
}): EqPlayer {
  const { ctx, destination, source, fade } = opts
  const norm = ctx.createGain()
  norm.gain.value = normGain(source.peak)
  const dry = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  filter.type = 'peaking'
  const comp = ctx.createGain()
  const wet = ctx.createGain()
  const env = ctx.createGain()
  env.gain.value = 0
  norm.connect(dry)
  norm.connect(filter)
  filter.connect(comp)
  comp.connect(wet)
  dry.connect(env)
  wet.connect(env)
  env.connect(destination)

  let side: Side = 'A'
  let node: AudioBufferSourceNode | null = null
  let playing = false
  let offset = opts.offset ?? Math.random() * source.buffer.duration
  let startedAt = 0

  const now = (when?: number) => Math.max(ctx.currentTime, when ?? 0)

  const applySide = (t: number, ramp: boolean) => {
    const pairs: [AudioParam, number][] = [
      [dry.gain, side === 'A' ? 1 : 0],
      [wet.gain, side === 'D' ? 1 : 0],
    ]
    for (const [g, v] of pairs) {
      g.cancelScheduledValues(t)
      if (ramp && playing) {
        g.setValueAtTime(g.value, t)
        g.linearRampToValueAtTime(v, t + SWITCH_RAMP_SEC)
      } else {
        g.setValueAtTime(v, t)
      }
    }
  }

  return {
    get side() {
      return side
    },
    get playing() {
      return playing
    },
    load(bell, when) {
      const t = now(when)
      // 원본으로 먼저 돌린 뒤 필터를 바꾼다 (D를 듣는 중에 필터가 바뀌는 소리가 나지 않게)
      side = 'A'
      applySide(t, true)
      const at = t + SWITCH_RAMP_SEC
      filter.frequency.setValueAtTime(bell.freq, at)
      filter.gain.setValueAtTime(bell.gainDb, at)
      filter.Q.setValueAtTime(bell.q, at)
      comp.gain.setValueAtTime(compensationGain(bell, ctx.sampleRate), at)
    },
    setSide(next, when) {
      if (next === side) return
      side = next
      applySide(now(when), true)
    },
    play(when) {
      if (playing) return
      const t = now(when)
      playing = true
      applySide(t, false)
      const n = ctx.createBufferSource()
      n.buffer = source.buffer
      n.loop = true
      n.connect(norm)
      n.start(t, offset % source.buffer.duration)
      startedAt = t
      node = n
      env.gain.cancelScheduledValues(t)
      env.gain.setValueAtTime(env.gain.value, t)
      env.gain.linearRampToValueAtTime(1, t + fade)
    },
    stop(when) {
      if (!playing || !node) return
      const t = now(when)
      playing = false
      offset += t - startedAt
      env.gain.cancelScheduledValues(t)
      env.gain.setValueAtTime(env.gain.value, t)
      env.gain.linearRampToValueAtTime(0, t + fade)
      const n = node
      node = null
      n.stop(t + fade + 0.01)
      n.onended = () => n.disconnect()
    },
    dispose() {
      try {
        node?.stop()
      } catch {
        /* 이미 멈춤 */
      }
      node = null
      playing = false
      env.disconnect()
    },
  }
}
