/**
 * 메트로놈 클릭 소리 합성 (Web Audio, 오디오 파일 없음)
 *
 * 레벨마다 음높이를 다르게 한다: 강 > 중 > 약 > 세분 (강 기준 0, -3, -5, -7반음)
 * 각 소리는 피크 약 0.5 이하, 꼬리는 짧게.
 */
import type { ClickLevel } from '../scheduler/types'
import type { SynthSound } from './types'

const SEMITONES: Record<ClickLevel, number> = { strong: 0, medium: -3, weak: -5, sub: -7 }

export function levelRatio(level: ClickLevel): number {
  return Math.pow(2, SEMITONES[level] / 12)
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>()

/** 0.25초 백색 잡음 버퍼 (컨텍스트마다 한 번 만든다) */
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let b = noiseCache.get(ctx)
  if (!b) {
    b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.25), ctx.sampleRate)
    const d = b.getChannelData(0)
    // 고정 시드: 매번 같은 소리가 나도록
    let seed = 12345
    for (let i = 0; i < d.length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff
      d[i] = (seed / 0x7fffffff) * 2 - 1
    }
    noiseCache.set(ctx, b)
  }
  return b
}

/** 빠른 어택 + 지수 감쇠 엔벨로프. 감쇠 시간(decay) 뒤에 거의 0 */
function envelope(ctx: BaseAudioContext, time: number, peak: number, decay: number, attack = 0.0007): GainNode {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, time)
  g.gain.linearRampToValueAtTime(peak, time + attack)
  g.gain.setTargetAtTime(0, time + attack, decay / 5)
  return g
}

function osc(
  ctx: BaseAudioContext,
  type: OscillatorType,
  freq: number,
  time: number,
  dur: number,
  out: AudioNode,
): OscillatorNode {
  const o = ctx.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(freq, time)
  o.connect(out)
  o.start(time)
  o.stop(time + dur)
  return o
}

function noise(ctx: BaseAudioContext, time: number, dur: number, out: AudioNode): AudioBufferSourceNode {
  const n = ctx.createBufferSource()
  n.buffer = noiseBuffer(ctx)
  n.connect(out)
  n.start(time)
  n.stop(time + dur)
  return n
}

function filter(ctx: BaseAudioContext, type: BiquadFilterType, freq: number, q: number, out: AudioNode): BiquadFilterNode {
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  f.connect(out)
  return f
}

/**
 * 우드블록 높음 (기본값): 단단한 나무 막대를 친 소리.
 * 짧은 대역 잡음으로 날카로운 어택을 만들고, 기음과 비정수배 배음을 짧게 감쇠시킨다.
 * 기음이 처음 몇 ms 동안 살짝 위에서 내려와 "똑" 하는 타격감이 난다.
 */
const woodblock: SynthSound = {
  kind: 'synth',
  play(ctx, t, level, out) {
    const f = 1850 * levelRatio(level)
    const body = envelope(ctx, t, 0.42, 0.055)
    body.connect(out)
    const o1 = ctx.createOscillator()
    o1.type = 'sine'
    o1.frequency.setValueAtTime(f * 1.06, t)
    o1.frequency.exponentialRampToValueAtTime(f, t + 0.006)
    o1.connect(body)
    o1.start(t)
    o1.stop(t + 0.09)

    const over = envelope(ctx, t, 0.14, 0.022)
    over.connect(out)
    const o2 = osc(ctx, 'sine', f * 2.73, t, 0.05, over)

    const hit = envelope(ctx, t, 0.3, 0.006, 0.0003)
    hit.connect(out)
    const n = noise(ctx, t, 0.02, filter(ctx, 'bandpass', f * 1.6, 1.4, hit))
    return [o1, o2, n]
  },
}

/** 클라베: 맑고 높은 단일 음, 우드블록보다 조금 긴 울림 */
const clave: SynthSound = {
  kind: 'synth',
  play(ctx, t, level, out) {
    const f = 2500 * levelRatio(level)
    const g = envelope(ctx, t, 0.4, 0.08, 0.0005)
    g.connect(out)
    const o = osc(ctx, 'sine', f, t, 0.12, g)
    const hit = envelope(ctx, t, 0.12, 0.004, 0.0003)
    hit.connect(out)
    const n = noise(ctx, t, 0.01, filter(ctx, 'highpass', 3000, 0.7, hit))
    return [o, n]
  },
}

/** 비프: 전자음 사인파 */
const beep: SynthSound = {
  kind: 'synth',
  play(ctx, t, level, out) {
    const f = 1320 * levelRatio(level)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.32, t + 0.002)
    g.gain.setValueAtTime(0.32, t + 0.045)
    g.gain.linearRampToValueAtTime(0, t + 0.06)
    g.connect(out)
    return [osc(ctx, 'sine', f, t, 0.065, g)]
  },
}

/** 림샷: 스네어 테를 친 짧고 단단한 소리 */
const rimshot: SynthSound = {
  kind: 'synth',
  play(ctx, t, level, out) {
    const r = levelRatio(level)
    const a = envelope(ctx, t, 0.3, 0.03, 0.0003)
    a.connect(out)
    const o1 = osc(ctx, 'triangle', 1750 * r, t, 0.05, a)
    const b = envelope(ctx, t, 0.22, 0.04, 0.0005)
    b.connect(out)
    const o2 = osc(ctx, 'sine', 470 * r, t, 0.06, b)
    const c = envelope(ctx, t, 0.25, 0.015, 0.0003)
    c.connect(out)
    const n = noise(ctx, t, 0.03, filter(ctx, 'highpass', 2200 * r, 0.8, c))
    return [o1, o2, n]
  },
}

/**
 * 하이햇(닫힘): 고역 잡음. 레벨이 높을수록 밝다.
 * 고역 잡음은 같은 피크에서도 에너지가 작아 묻히기 쉬우므로, 대역을 넓히고 레벨과 꼬리를 늘려
 * 60ms RMS를 우드블록과 비슷하게 맞췄다 (피크는 약 -3dBFS 이하)
 */
const hihat: SynthSound = {
  kind: 'synth',
  play(ctx, t, level, out) {
    const r = levelRatio(level)
    const g = envelope(ctx, t, 0.63, 0.075, 0.0004)
    g.connect(out)
    const bp = filter(ctx, 'bandpass', 8500 * r, 0.55, g)
    const hp = filter(ctx, 'highpass', 4800 * r, 0.7, bp)
    return [noise(ctx, t, 0.1, hp)]
  },
}

export const SYNTHS = { woodblock, clave, beep, rimshot, hihat } as const
