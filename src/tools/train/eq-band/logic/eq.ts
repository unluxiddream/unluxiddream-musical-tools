/**
 * 피킹(벨) EQ 계산. Web Audio의 BiquadFilterNode 'peaking'과 같은 식(RBJ 쿡북)을 쓴다.
 * 화면의 곡선과 음량 보정이 실제로 들리는 필터와 어긋나지 않게 하려는 것.
 */

export interface Bell {
  /** 중심 주파수 (Hz) */
  freq: number
  /** 게인 (dB). 양수 부스트, 음수 컷 */
  gainDb: number
  q: number
}

/** 주파수 f에서 필터의 크기 (선형 배율) */
export function bellMagnitude(f: number, bell: Bell, sampleRate: number): number {
  const A = 10 ** (bell.gainDb / 40)
  const w0 = (2 * Math.PI * bell.freq) / sampleRate
  const alpha = Math.sin(w0) / (2 * bell.q)
  const cos = Math.cos(w0)
  const b0 = 1 + alpha * A
  const b1 = -2 * cos
  const b2 = 1 - alpha * A
  const a0 = 1 + alpha / A
  const a1 = -2 * cos
  const a2 = 1 - alpha / A
  const w = (2 * Math.PI * f) / sampleRate
  // H(e^jw) = (b0 + b1 e^-jw + b2 e^-2jw) / (a0 + a1 e^-jw + a2 e^-2jw)
  const c1 = Math.cos(w)
  const s1 = Math.sin(w)
  const c2 = Math.cos(2 * w)
  const s2 = Math.sin(2 * w)
  const nr = b0 + b1 * c1 + b2 * c2
  const ni = -(b1 * s1 + b2 * s2)
  const dr = a0 + a1 * c1 + a2 * c2
  const di = -(a1 * s1 + a2 * s2)
  return Math.sqrt((nr * nr + ni * ni) / (dr * dr + di * di))
}

export function bellDb(f: number, bell: Bell, sampleRate: number): number {
  return 20 * Math.log10(bellMagnitude(f, bell, sampleRate))
}

/**
 * 비교에 쓰는 핑크노이즈 생성기(Paul Kellet 필터, audio/sources/pinkNoise.ts)의 전력 스펙트럼.
 * 생성기는 백색잡음에 아래 필터를 거는 것과 같다.
 *   H(z) = 0.5362 + 0.115926 z⁻¹ + Σ c / (1 − p z⁻¹)
 * 이상적인 1/f와 달리 20 Hz 아래, 20 kHz 위에도 에너지가 있으므로, 보정은 이 실제 모양으로 계산한다.
 */
const PINK_POLES: readonly [p: number, c: number][] = [
  [0.99886, 0.0555179],
  [0.99332, 0.0750759],
  [0.969, 0.153852],
  [0.8665, 0.3104856],
  [0.55, 0.5329522],
  [-0.7616, -0.016898],
]

export function pinkPower(f: number, sampleRate: number): number {
  const w = (2 * Math.PI * f) / sampleRate
  const c1 = Math.cos(w)
  const s1 = Math.sin(w)
  // 0.5362 + 0.115926 e^-jw
  let re = 0.5362 + 0.115926 * c1
  let im = -0.115926 * s1
  for (const [p, c] of PINK_POLES) {
    // c / (1 - p e^-jw)
    const dr = 1 - p * c1
    const di = p * s1
    const d2 = dr * dr + di * di
    re += (c * dr) / d2
    im -= (c * di) / d2
  }
  return re * re + im * im
}

/** 보정 계산: 1 Hz부터 나이퀴스트까지 로그 간격으로 적분한다 (df = f · d(ln f)) */
const COMP_LO = 1
const COMP_POINTS = 2000

/**
 * 핑크노이즈에 EQ를 걸었을 때 원본과 평균 음량(RMS)이 같아지도록 곱할 배율.
 * 부스트면 1보다 작고, 컷이면 1보다 크다.
 */
export function compensationGain(bell: Bell, sampleRate: number): number {
  const hi = sampleRate / 2
  const span = Math.log(hi / COMP_LO)
  let num = 0
  let den = 0
  for (let i = 0; i < COMP_POINTS; i++) {
    const f = COMP_LO * Math.exp((span * (i + 0.5)) / COMP_POINTS)
    const weight = pinkPower(f, sampleRate) * f
    const m = bellMagnitude(f, bell, sampleRate)
    num += weight * m * m
    den += weight
  }
  return Math.sqrt(den / num)
}
