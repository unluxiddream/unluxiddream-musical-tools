import { dbToGain } from '../../../../audio/gain'
import { sideLevelDb, type Side } from '../logic/questions'
import { normGain } from './headroom'
import type { PreparedSource } from './source'

/** A/D 전환 램프. 클릭 소리가 나지 않을 만큼만 짧게 */
export const SWITCH_RAMP_SEC = 0.01

export interface Levels {
  originDb: number
  gainDb: number
}

export interface ComparePlayer {
  /** 새 문제의 음량을 넣고 A(원본)로 돌린다. 재생 중이면 끊지 않고 이어진다 */
  load(levels: Levels, when?: number): void
  /** A/D 전환. 소스는 계속 재생되고 게인만 바뀐다 */
  setSide(side: Side, when?: number): void
  play(when?: number): void
  stop(when?: number): void
  readonly side: Side
  readonly playing: boolean
  dispose(): void
}

/**
 * 소스 하나를 계속 재생하면서 게인만 바꾸는 비교 재생기.
 *
 *   버퍼(루프) → 정규화 게인(고정) → A/D 게인 → 재생/정지 페이드 → destination
 *
 * when을 받는 것은 OfflineAudioContext 테스트에서 시각을 정해 두려는 것. 화면에서는 생략한다.
 */
export function createComparePlayer(opts: {
  ctx: BaseAudioContext
  destination: AudioNode
  source: PreparedSource
  fade: number
  /** 재생 시작 위치 (초). 없으면 무작위 */
  offset?: number
}): ComparePlayer {
  const { ctx, destination, source, fade } = opts
  const norm = ctx.createGain()
  norm.gain.value = normGain(source.peak)
  const ab = ctx.createGain()
  const env = ctx.createGain()
  env.gain.value = 0
  norm.connect(ab)
  ab.connect(env)
  env.connect(destination)

  let levels: Levels = { originDb: 0, gainDb: 0 }
  let side: Side = 'A'
  let target = 1
  let node: AudioBufferSourceNode | null = null
  let playing = false
  /** 정지했다 다시 재생할 때 이어서 들리도록 위치를 기억한다 */
  let offset = opts.offset ?? Math.random() * source.buffer.duration
  let startedAt = 0

  const now = (when?: number) => Math.max(ctx.currentTime, when ?? 0)

  const applyGain = (t: number, ramp: boolean) => {
    const next = dbToGain(sideLevelDb(levels.originDb, levels.gainDb, side))
    const g = ab.gain
    g.cancelScheduledValues(t)
    if (ramp && playing) {
      g.setValueAtTime(target, t)
      g.linearRampToValueAtTime(next, t + SWITCH_RAMP_SEC)
    } else {
      g.setValueAtTime(next, t)
    }
    target = next
  }

  return {
    get side() {
      return side
    },
    get playing() {
      return playing
    },
    load(next, when) {
      levels = next
      side = 'A'
      applyGain(now(when), true)
    },
    setSide(next, when) {
      if (next === side) return
      side = next
      applyGain(now(when), true)
    },
    play(when) {
      if (playing) return
      const t = now(when)
      playing = true
      applyGain(t, false)
      const n = ctx.createBufferSource()
      n.buffer = source.buffer
      n.loop = true
      n.connect(norm)
      n.start(t, offset % source.buffer.duration)
      startedAt = t
      node = n
      // 정지 페이드가 끝나기 전에 다시 누른 경우도 지금 값에서 이어서 올린다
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
