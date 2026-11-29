import { OfflineAudioContext } from 'node-web-audio-api'
import { describe, expect, it } from 'vitest'
import { createMasterChain, FADE_SEC } from '../../../../audio/engine'
import { dbToGain, gainToDb } from '../../../../audio/gain'
import { seededRng } from '../../../../lib/random'
import type { Side } from '../logic/questions'
import { MAX_OFFSET_DB, WORST_PEAK_DBFS } from './headroom'
import { createComparePlayer, SWITCH_RAMP_SEC, type Levels } from './player'
import { makeLoopingPink, measure, preparePink } from './source'

const SR = 48000
const SECONDS = 2

interface RenderOpts {
  levels: Levels
  side: Side
  /** 이 시각에 D로 바꾼다 */
  switchAt?: number
  /** 공통 마스터 체인(볼륨 → 리미터)을 거칠지 */
  master?: boolean
  /** 정규화 뒤에 더 키운다 (리미터가 실제로 작동하는지 확인용) */
  extraDb?: number
}

async function render({ levels, side, switchAt, master = true, extraDb = 0 }: RenderOpts) {
  const ctx = new OfflineAudioContext(1, SR * SECONDS, SR)
  // 버퍼는 시드 고정. 렌더마다 같은 소리
  const source = preparePink(ctx, seededRng(42), 3)
  let dest: AudioNode = ctx.destination
  let limiter: DynamicsCompressorNode | null = null
  if (master) {
    const chain = createMasterChain(ctx)
    dest = chain.input
    limiter = chain.limiter
  }
  if (extraDb) {
    const boost = ctx.createGain()
    boost.gain.value = dbToGain(extraDb)
    boost.connect(dest)
    dest = boost
  }
  const p = createComparePlayer({ ctx, destination: dest, source, fade: FADE_SEC, offset: 0 })
  p.load(levels)
  p.setSide(side)
  p.play(0)
  if (switchAt !== undefined) p.setSide('D', switchAt)
  const buf = await ctx.startRendering()
  return { data: buf.getChannelData(0).slice(), reduction: limiter?.reduction ?? 0 }
}

/** 페이드 인이 끝난 뒤 구간의 RMS (dB) */
function steadyRmsDb(data: Float32Array): number {
  return gainToDb(measure(data.subarray(Math.floor(SR * 0.1), Math.floor(SR * (SECONDS - 0.1)))).rms)
}

const CASES: Levels[] = [
  { originDb: 3, gainDb: 9 },
  { originDb: -3, gainDb: -9 },
  { originDb: 3, gainDb: -9 },
  { originDb: -3, gainDb: 9 },
  { originDb: 0, gainDb: 0.5 },
  { originDb: 1.37, gainDb: -2.5 },
  { originDb: -2.81, gainDb: 6 },
]

describe('비교 재생 실제 출력 (OfflineAudioContext)', () => {
  it.each(CASES)('원본 $originDb dB, 게인 $gainDb dB: RMS 차이가 의도한 게인과 ±0.05 dB 이내', async (levels) => {
    const a = await render({ levels, side: 'A' })
    const d = await render({ levels, side: 'D' })
    expect(Math.abs(steadyRmsDb(d.data) - steadyRmsDb(a.data) - levels.gainDb)).toBeLessThan(0.05)
  })

  it('가장 큰 경우(원본 +3 dB, 게인 +9 dB)에도 샘플 피크 −1 dBFS 미만, 설계값 −6 dBFS 이하', async () => {
    expect(MAX_OFFSET_DB).toBe(12)
    const d = await render({ levels: { originDb: 3, gainDb: 9 }, side: 'D', master: false })
    const peakDb = gainToDb(measure(d.data).peak)
    expect(peakDb).toBeLessThan(-1)
    expect(peakDb).toBeLessThanOrEqual(WORST_PEAK_DBFS + 0.01)
  })

  it('가장 큰 경우에도 마스터 리미터 게인 감소량 0, 출력이 입력에 정확히 비례', async () => {
    // node-web-audio-api의 reduction 값에는 컴프레서 고정 메이크업 게인이 섞여 있다 (무음에서도 +1.71 dB).
    // 그래서 무음일 때 값과 같으면 "줄이지 않음"
    const idle = (await render({ levels: { originDb: -200, gainDb: 0 }, side: 'A' })).reduction
    const levels = { originDb: 3, gainDb: 9 }
    const a = await render({ levels, side: 'A' })
    const d = await render({ levels, side: 'D' })
    expect(a.reduction - idle).toBeCloseTo(0, 6)
    expect(d.reduction - idle).toBeCloseTo(0, 6)
    // 마스터 체인을 거친 최종 출력도 −1 dBFS 미만
    expect(gainToDb(measure(d.data).peak)).toBeLessThan(-1)
    // 리미터가 한 샘플이라도 줄였다면 D = A × 게인 관계가 깨진다
    const g = dbToGain(levels.gainDb)
    const peak = measure(d.data).peak
    let worst = 0
    for (let i = 0; i < d.data.length; i++) worst = Math.max(worst, Math.abs(d.data[i] - a.data[i] * g))
    expect(worst / peak).toBeLessThan(1e-4)
  })

  it('리미터가 작동하면 이 검사가 잡아낸다 (검사 자체 확인, 추가)', async () => {
    const levels = { originDb: 3, gainDb: 9 }
    const a = await render({ levels, side: 'A', extraDb: 12 })
    const d = await render({ levels, side: 'D', extraDb: 12 })
    const g = dbToGain(levels.gainDb)
    let worst = 0
    for (let i = 0; i < d.data.length; i++) worst = Math.max(worst, Math.abs(d.data[i] - a.data[i] * g))
    expect(worst / measure(d.data).peak).toBeGreaterThan(1e-2)
  })

  it('A → D 전환은 같은 위치에서 이어지고, 램프 구간에 튀는 값이 없다 (추가)', async () => {
    const levels = { originDb: -1, gainDb: 6 }
    const at = 1
    const a = await render({ levels, side: 'A', master: false })
    const d = await render({ levels, side: 'D', master: false })
    const sw = await render({ levels, side: 'A', switchAt: at, master: false })
    const s0 = Math.floor(SR * at)
    const s1 = Math.ceil(SR * (at + SWITCH_RAMP_SEC)) + 1
    const peak = measure(d.data).peak
    let before = 0
    let after = 0
    let overshoot = 0
    for (let i = Math.floor(SR * 0.1); i < s0; i++) before = Math.max(before, Math.abs(sw.data[i] - a.data[i]))
    for (let i = s1; i < sw.data.length; i++) after = Math.max(after, Math.abs(sw.data[i] - d.data[i]))
    for (let i = s0; i < s1; i++) overshoot = Math.max(overshoot, Math.abs(sw.data[i]) - Math.max(Math.abs(a.data[i]), Math.abs(d.data[i])))
    expect(before / peak).toBeLessThan(1e-5)
    expect(after / peak).toBeLessThan(1e-5)
    expect(overshoot / peak).toBeLessThan(1e-5)
  })
})

describe('루프 이음새 (추가)', () => {
  it('버퍼 끝 → 처음으로 넘어갈 때의 샘플 변화가 버퍼 안의 일반적인 변화 범위 안', () => {
    const n = SR * 2
    const data = makeLoopingPink(n, SR * 0.05, seededRng(3))
    let maxStep = 0
    for (let i = 1; i < n; i++) maxStep = Math.max(maxStep, Math.abs(data[i] - data[i - 1]))
    expect(Math.abs(data[0] - data[n - 1])).toBeLessThan(maxStep)
  })

  it('평균(DC)이 0', () => {
    const data = makeLoopingPink(SR, SR * 0.05, seededRng(4))
    let mean = 0
    for (const v of data) mean += v
    expect(Math.abs(mean / data.length)).toBeLessThan(1e-6)
  })
})
