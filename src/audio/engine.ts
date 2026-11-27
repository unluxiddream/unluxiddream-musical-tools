import { getSettings, subscribeSettings } from '../lib/settings'
import { dbToGain, volumeToGain } from './gain'

/**
 * 공통 오디오 엔진.
 *
 *   소스 → 보이스 gain(페이드·레벨) → [StereoPanner] → 툴 bus gain → 마스터 gain(설정 볼륨)
 *        → 안전 리미터(DynamicsCompressor) → 스피커
 *
 * AudioContext는 브라우저 자동재생 정책(특히 iOS) 때문에 사용자의 클릭 안에서만 만들고 재개한다.
 * ensureAudio()는 반드시 클릭 핸들러 안에서, 다른 await보다 먼저 호출해야 한다.
 */

export const FADE_SEC = 0.015

let ctx: AudioContext | null = null
let master: GainNode | null = null
const buses = new Map<string, GainNode>()

function createGraph(): AudioContext {
  // iOS 17+ 사파리: 무음 스위치가 켜져 있어도 Web Audio가 들리도록 재생 세션으로 지정
  const nav = navigator as Navigator & { audioSession?: { type: string } }
  if (nav.audioSession) {
    try {
      nav.audioSession.type = 'playback'
    } catch {
      /* 지원하지 않으면 무시 */
    }
  }

  const c = new AudioContext({ latencyHint: 'interactive' })

  const limiter = c.createDynamicsCompressor()
  limiter.threshold.value = -3
  limiter.knee.value = 0
  limiter.ratio.value = 20
  limiter.attack.value = 0.002
  limiter.release.value = 0.1
  limiter.connect(c.destination)

  master = c.createGain()
  const s = getSettings()
  master.gain.value = volumeToGain(s.volume, s.muted)
  master.connect(limiter)

  subscribeSettings(() => {
    if (!master || !ctx) return
    const st = getSettings()
    master.gain.setTargetAtTime(volumeToGain(st.volume, st.muted), ctx.currentTime, 0.02)
  })

  return c
}

/** 사용자 클릭 안에서 호출. 컨텍스트를 만들거나 깨운다. */
export function ensureAudio(): AudioContext {
  if (!ctx) ctx = createGraph()
  if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
    void ctx.resume()
  }
  return ctx
}

export function getAudioContext(): AudioContext | null {
  return ctx
}

/** 툴별 gain 버스. 툴마다 하나씩 만들어 재사용한다. */
export function getToolBus(toolId: string): GainNode {
  const c = ensureAudio()
  let bus = buses.get(toolId)
  if (!bus) {
    bus = c.createGain()
    bus.connect(master!)
    buses.set(toolId, bus)
  }
  return bus
}

export interface Voice {
  /** 페이드아웃 후 멈춘다 */
  stop(): void
  /** 자연스럽게 끝났거나 stop() 후 완전히 멈추면 resolve */
  ended: Promise<void>
}

export interface PlayOptions {
  toolId: string
  /** 소스 노드를 만드는 함수. 아직 start()하지 않은 상태로 돌려준다. */
  createSource: (ctx: AudioContext) => AudioScheduledSourceNode
  duration: number
  gainDb: number
  /** -1(왼쪽) ~ 1(오른쪽). 주지 않으면 패너를 거치지 않는다. */
  pan?: number
  fade?: number
}

/** 페이드 인/아웃이 들어간 한 번의 재생 */
export function playVoice(opts: PlayOptions): Voice {
  const c = ensureAudio()
  const fade = opts.fade ?? FADE_SEC
  const bus = getToolBus(opts.toolId)

  const src = opts.createSource(c)
  const env = c.createGain()
  src.connect(env)

  let tail: AudioNode = env
  if (opts.pan !== undefined) {
    const panner = c.createStereoPanner()
    panner.pan.value = Math.max(-1, Math.min(1, opts.pan))
    env.connect(panner)
    tail = panner
  }
  tail.connect(bus)

  const peak = dbToGain(opts.gainDb)
  // 시작 직후 스케줄 지연이 있어도 클릭이 나지 않도록 아주 조금 뒤에서 시작
  const t0 = c.currentTime + 0.01
  const t1 = t0 + Math.max(opts.duration, fade * 2)
  env.gain.setValueAtTime(0, t0)
  env.gain.linearRampToValueAtTime(peak, t0 + fade)
  env.gain.setValueAtTime(peak, t1 - fade)
  env.gain.linearRampToValueAtTime(0, t1)

  src.start(t0)
  src.stop(t1 + 0.02)

  let stopped = false
  const ended = new Promise<void>((resolve) => {
    src.onended = () => {
      try {
        tail.disconnect()
        env.disconnect()
      } catch {
        /* 이미 끊김 */
      }
      resolve()
    }
  })

  return {
    ended,
    stop() {
      if (stopped) return
      stopped = true
      const now = c.currentTime
      if (now >= t1) return
      const current = env.gain.value
      env.gain.cancelScheduledValues(now)
      env.gain.setValueAtTime(current, now)
      env.gain.linearRampToValueAtTime(0, now + fade)
      try {
        src.stop(now + fade + 0.01)
      } catch {
        /* 이미 멈춤 */
      }
    },
  }
}
