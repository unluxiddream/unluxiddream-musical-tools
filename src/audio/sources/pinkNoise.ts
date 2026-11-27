/**
 * 핑크노이즈(1/f) 버퍼를 코드로 만든다. 음원 파일이 필요 없다.
 * Paul Kellet의 정밀 필터(화이트 노이즈를 7개 1차 필터로 걸러 -3dB/oct 기울기)를 쓴다.
 * RMS가 TARGET_RMS가 되도록 정규화해서, 다른 소스와 레벨 기준을 맞춘다.
 */
const SECONDS = 4
const TARGET_RMS = 0.125 // ≈ -18 dBFS RMS

const cache = new WeakMap<BaseAudioContext, AudioBuffer>()

export function generatePinkNoise(length: number, random: () => number = Math.random): Float32Array {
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
  // RMS 정규화 + 피크가 1을 넘지 않게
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
