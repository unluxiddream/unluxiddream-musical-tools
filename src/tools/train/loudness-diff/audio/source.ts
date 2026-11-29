import { pinkNoiseRaw } from '../../../../audio/sources/pinkNoise'

/**
 * 비교에 쓰는 음원. 1차는 핑크노이즈만 있다.
 * 2차(음악으로 훈련하기: 사용자 파일, 사이트 제공 음악)는 같은 모양으로 붙인다.
 * 재생기는 peak를 보고 정규화하므로 어떤 음원이든 같은 헤드룸이 보장된다.
 */
export interface PreparedSource {
  buffer: AudioBuffer
  /** 버퍼 전체의 샘플 피크 (선형, 모든 채널 중 최댓값) */
  peak: number
  /** 버퍼 전체의 RMS (선형) */
  rms: number
}

export interface CompareSource {
  id: 'pink'
  prepare(ctx: BaseAudioContext): Promise<PreparedSource>
}

/** 핑크노이즈 길이. 30초면 반복이 귀에 띄지 않는다 */
export const PINK_SECONDS = 30
/** 루프 이음새를 감추는 크로스페이드 길이 */
export const LOOP_XFADE_SEC = 0.05

/**
 * 루프용 핑크노이즈를 만든다.
 * length + 크로스페이드 길이만큼 만든 뒤, 넘친 끝부분을 앞부분에 섞어 넣는다.
 * 그러면 버퍼 끝 → 처음으로 넘어갈 때 원래 이어지던 샘플로 이어져 이음새가 없다.
 * 평균(DC)도 뺀다.
 */
export function makeLoopingPink(length: number, xfade: number, random: () => number = Math.random): Float32Array<ArrayBuffer> {
  const raw = pinkNoiseRaw(length + xfade, random)
  const out = new Float32Array(length)
  out.set(raw.subarray(0, length))
  for (let i = 0; i < xfade; i++) {
    // 서로 상관이 거의 없는 두 잡음을 섞으므로 등전력 곡선
    const t = (i + 0.5) / xfade
    out[i] = raw[i] * Math.sin((t * Math.PI) / 2) + raw[length + i] * Math.cos((t * Math.PI) / 2)
  }
  let mean = 0
  for (let i = 0; i < length; i++) mean += out[i]
  mean /= length
  for (let i = 0; i < length; i++) out[i] -= mean
  return out
}

export function measure(data: Float32Array): { peak: number; rms: number } {
  let peak = 0
  let sum = 0
  for (let i = 0; i < data.length; i++) {
    const v = data[i]
    sum += v * v
    if (Math.abs(v) > peak) peak = Math.abs(v)
  }
  return { peak, rms: Math.sqrt(sum / data.length) }
}

const cache = new WeakMap<BaseAudioContext, PreparedSource>()

export function preparePink(ctx: BaseAudioContext, random: () => number = Math.random, seconds = PINK_SECONDS): PreparedSource {
  const length = Math.floor(ctx.sampleRate * seconds)
  const data = makeLoopingPink(length, Math.floor(ctx.sampleRate * LOOP_XFADE_SEC), random)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  buffer.copyToChannel(data, 0)
  return { buffer, ...measure(data) }
}

export const PINK_SOURCE: CompareSource = {
  id: 'pink',
  async prepare(ctx) {
    let p = cache.get(ctx)
    if (!p) {
      p = preparePink(ctx)
      cache.set(ctx, p)
    }
    return p
  },
}
