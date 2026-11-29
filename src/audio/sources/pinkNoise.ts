const SECONDS = 4
const TARGET_RMS = 0.125

const cache = new WeakMap<BaseAudioContext, AudioBuffer>()

/**
 * 정규화하기 전 핑크노이즈 (Paul Kellet의 refined 필터: 백색잡음을 1차 필터 7개로 걸러 −3 dB/oct을 만든다).
 * 레벨은 대략 RMS 0.1 안팎. 쓰는 쪽에서 원하는 기준으로 정규화한다.
 */
export function pinkNoiseRaw(length: number, random: () => number = Math.random): Float32Array {
  const out = new Float32Array(length)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
  for (let i = 0; i < length; i++) {
    const w = random() * 2 - 1
    b0 = 0.99886 * b0 + w * 0.0555179
    b1 = 0.99332 * b1 + w * 0.0750759
    b2 = 0.969 * b2 + w * 0.153852
    b3 = 0.8665 * b3 + w * 0.3104856
    b4 = 0.55 * b4 + w * 0.5329522
    b5 = -0.7616 * b5 - w * 0.016898
    out[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362
    b6 = w * 0.115926
  }
  return out
}

export function generatePinkNoise(length: number, random: () => number = Math.random): Float32Array {
  const out = pinkNoiseRaw(length, random)
  let sum = 0
  let peak = 0
  for (let i = 0; i < length; i++) {
    sum += out[i] * out[i]
    peak = Math.max(peak, Math.abs(out[i]))
  }
  const rms = Math.sqrt(sum / length) || 1
  const scale = Math.min(TARGET_RMS / rms, 0.98 / (peak || 1))
  for (let i = 0; i < length; i++) out[i] *= scale
  return out
}

function getBuffer(ctx: BaseAudioContext): AudioBuffer {
  let buf = cache.get(ctx)
  if (!buf) {
    const length = Math.floor(ctx.sampleRate * SECONDS)
    buf = ctx.createBuffer(1, length, ctx.sampleRate)
    buf.getChannelData(0).set(generatePinkNoise(length))
    cache.set(ctx, buf)
  }
  return buf
}

export function pinkNoiseSource() {
  return (ctx: AudioContext): AudioBufferSourceNode => {
    const src = ctx.createBufferSource()
    src.buffer = getBuffer(ctx)
    src.loop = true
    return src
  }
}
