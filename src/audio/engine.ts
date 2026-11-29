import { getSettings, subscribeSettings } from '../lib/settings'
import { dbToGain, volumeToGain } from './gain'

export const FADE_SEC = 0.015

/** 공통 마스터 리미터 설정. 이 값보다 큰 신호가 들어오면 소리를 줄인다 */
export const LIMITER = { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 } as const

/**
 * 마스터 볼륨 → 리미터 → 출력. 실제 엔진과 오프라인 테스트가 같은 설정을 쓰도록 분리했다.
 * input(마스터 볼륨) 게인은 1로 만들어 두고, 엔진이 사용자 볼륨으로 바꾼다.
 */
export function createMasterChain(c: BaseAudioContext): { input: GainNode; limiter: DynamicsCompressorNode } {
  const limiter = c.createDynamicsCompressor()
  limiter.threshold.value = LIMITER.threshold
  limiter.knee.value = LIMITER.knee
  limiter.ratio.value = LIMITER.ratio
  limiter.attack.value = LIMITER.attack
  limiter.release.value = LIMITER.release
  limiter.connect(c.destination)
  const input = c.createGain()
  input.connect(limiter)
  return { input, limiter }
}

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

  const chain = createMasterChain(c)
  master = chain.input
  const s = getSettings()
  master.gain.value = volumeToGain(s.volume, s.muted)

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
  stop(): void
  ended: Promise<void>
}

export interface PlayOptions {
  toolId: string
  createSource: (ctx: AudioContext) => AudioScheduledSourceNode
  duration: number
  gainDb: number
  pan?: number
  fade?: number
  /** 시작 시각 (AudioContext 시간). 없거나 지났으면 바로 */
  when?: number
}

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
  const t0 = Math.max(c.currentTime + 0.01, opts.when ?? 0)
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
