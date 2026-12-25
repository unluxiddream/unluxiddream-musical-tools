/** 히트 지점에 박이 맞는 템포 찾기와 마디 위치 계산 */

export type Grid = '4' | '8' | '16' | '8t'
export const GRIDS: readonly Grid[] = ['4', '8', '16', '8t']

/** 격자 한 칸의 길이 (4분음표 단위) */
export const GRID_QUARTERS: Record<Grid, number> = { '4': 1, '8': 1 / 2, '16': 1 / 4, '8t': 1 / 3 }

export const BPM_LIMIT_MIN = 20
export const BPM_LIMIT_MAX = 400
export const MAX_RESULTS = 10
/** 이 범위 안의 비슷한 BPM은 순위가 높은 하나만 남긴다 */
const NEAR_BPM = 0.1
/** 같은 히트를 맞히는 연속 구간을 하나로 묶을 때의 최대 폭 */
const PLATEAU_WIDTH = 0.5

export interface HitInput {
  /** 음악 시작점 기준 초 */
  t: number
  must: boolean
}

export interface SearchParams {
  hits: readonly HitInput[]
  bpmMin: number
  bpmMax: number
  integerOnly: boolean
  grid: Grid
  /** 허용 오차 (초) */
  tol: number
  /** 시작점 이동도 함께 찾기 */
  searchOffset: boolean
}

export interface HitEval {
  /** 히트 시각 − 가장 가까운 격자 시각 (초) */
  err: number
  ok: boolean
}

export interface Evaluation {
  bpm: number
  /** 음악 시작점 이동 (초). 양수면 박 격자를 늦춘다 */
  offset: number
  hits: HitEval[]
  mustOk: number
  mustTotal: number
  ok: number
  total: number
  /** 맞은 히트의 평균 |오차| (초). 맞은 히트가 없으면 0 */
  meanErr: number
}

export const gridSeconds = (bpm: number, grid: Grid) => (60 / bpm) * GRID_QUARTERS[grid]

const EPS = 1e-9

export function evaluate(hits: readonly HitInput[], bpm: number, offset: number, grid: Grid, tol: number): Evaluation {
  const p = gridSeconds(bpm, grid)
  let mustOk = 0
  let mustTotal = 0
  let ok = 0
  let sum = 0
  const out = hits.map((h) => {
    const x = (h.t - offset) / p
    const err = (x - Math.round(x)) * p
    const hit = Math.abs(err) <= tol + EPS
    if (h.must) mustTotal++
    if (hit) {
      ok++
      sum += Math.abs(err)
      if (h.must) mustOk++
    }
    return { err, ok: hit }
  })
  return { bpm, offset, hits: out, mustOk, mustTotal, ok, total: hits.length, meanErr: ok ? sum / ok : 0 }
}

/** 템포 하나를 새 배열 없이 빠르게 훑기 위한 작업 공간 */
class Scanner {
  readonly n: number
  readonly t: Float64Array
  readonly must: Uint8Array
  readonly mask: Uint8Array
  private readonly nMust: number
  private readonly mustPh: Float64Array
  private readonly normPh: Float64Array
  ok = 0
  mustOk = 0
  sum = 0

  constructor(hits: readonly HitInput[]) {
    this.n = hits.length
    this.t = Float64Array.from(hits, (h) => h.t)
    this.must = Uint8Array.from(hits, (h) => (h.must ? 1 : 0))
    this.mask = new Uint8Array(this.n)
    this.nMust = hits.filter((h) => h.must).length
    this.mustPh = new Float64Array(this.nMust * 2)
    this.normPh = new Float64Array((this.n - this.nMust) * 2)
  }

  /** 위상을 정렬해 [0, 2p)에 두 번 깐다 */
  private fill(p: number) {
    let im = 0
    let iN = 0
    for (let i = 0; i < this.n; i++) {
      const ph = ((this.t[i] % p) + p) % p
      if (this.must[i]) this.mustPh[im++] = ph
      else this.normPh[iN++] = ph
    }
    for (const [arr, k] of [
      [this.mustPh, im],
      [this.normPh, iN],
    ] as const) {
      arr.subarray(0, k).sort()
      for (let i = 0; i < k; i++) arr[k + i] = arr[i] + p
    }
  }

  /**
   * 격자 원점(시작점 이동)을 찾는다. 꼭 맞아야 하는 히트를 먼저, 그다음 맞는 수가 가장 많게.
   * 구간 [φ−tol, φ+tol]이 가장 많이 겹치는 곳은 어느 구간의 왼쪽 끝이다.
   * 결과는 −격자/2 이상 격자/2 미만.
   */
  offset(p: number, tol: number): number {
    if (this.n === 0 || 2 * tol >= p) return 0
    this.fill(p)
    const big = this.n + 1
    const lm = this.nMust * 2
    const ln = (this.n - this.nMust) * 2
    let best = -1
    let at = 0
    const mp = this.mustPh
    const np = this.normPh
    // 후보(어느 한 구간의 왼쪽 끝)를 오름차순으로 훑으며, 덮는 구간 수를 포인터로 센다
    for (const [cand, lc] of [
      [mp, lm],
      [np, ln],
    ] as const) {
      let mLo = 0
      let mHi = 0
      let nLo = 0
      let nHi = 0
      for (let j = 0; j < lc; j++) {
        const x = cand[j] - tol
        const lo = x - tol - EPS
        const hi = x + tol + EPS
        while (mLo < lm && mp[mLo] < lo) mLo++
        while (mHi < lm && mp[mHi] <= hi) mHi++
        while (nLo < ln && np[nLo] < lo) nLo++
        while (nHi < ln && np[nHi] <= hi) nHi++
        const w = big * (mHi - mLo) + (nHi - nLo)
        if (w > best) {
          best = w
          at = x
        }
      }
    }
    // 덮이는 히트들의 가운데로 옮겨 최대 오차를 줄인다
    let mn = Infinity
    let mx = -Infinity
    for (let i = 0; i < this.n; i++) {
      let d = this.t[i] - at
      d -= Math.round(d / p) * p
      if (Math.abs(d) <= tol + EPS) {
        if (d < mn) mn = d
        if (d > mx) mx = d
      }
    }
    const o = at + (mn <= mx ? (mn + mx) / 2 : 0)
    return o - Math.round(o / p) * p
  }

  /** 맞은 수와 오차 합을 필드에, 맞았는지를 mask에 적는다 */
  score(p: number, offset: number, tol: number) {
    let ok = 0
    let mustOk = 0
    let sum = 0
    for (let i = 0; i < this.n; i++) {
      const x = (this.t[i] - offset) / p
      const e = Math.abs((x - Math.round(x)) * p)
      const hit = e <= tol + EPS
      this.mask[i] = hit ? 1 : 0
      if (hit) {
        ok++
        sum += e
        if (this.must[i]) mustOk++
      }
    }
    this.ok = ok
    this.mustOk = mustOk
    this.sum = sum
  }
}

export function bestOffset(hits: readonly HitInput[], bpm: number, grid: Grid, tol: number): number {
  return new Scanner(hits).offset(gridSeconds(bpm, grid), tol)
}

/** 연속 탐색 간격. 가장 늦은 히트에서 한 칸 차이가 허용 오차의 절반을 넘지 않게 */
export function scanStep(params: Pick<SearchParams, 'hits' | 'bpmMin' | 'tol' | 'integerOnly'>): number {
  if (params.integerOnly) return 1
  const tmax = Math.max(1e-3, ...params.hits.map((h) => Math.abs(h.t)))
  const want = (params.tol * params.bpmMin) / (2 * tmax)
  for (const s of [0.01, 0.005, 0.002]) if (s <= want) return s
  return 0.001
}

/** 둥근 정도. 정수 > .5 > .1 > .01 > 그 밖 */
export function roundness(bpm: number): number {
  const r = (k: number) => Math.abs(bpm * k - Math.round(bpm * k)) < 1e-6
  if (r(1)) return 4
  if (r(2)) return 3
  if (r(10)) return 2
  if (r(100)) return 1
  return 0
}

type Rep = Pick<Evaluation, 'bpm' | 'offset' | 'ok' | 'mustOk' | 'meanErr'>

/** a가 b보다 앞 순위면 음수 */
export function compareEval(a: Rep, b: Rep): number {
  if (a.mustOk !== b.mustOk) return b.mustOk - a.mustOk
  if (a.ok !== b.ok) return b.ok - a.ok
  // 0.5 ms 안쪽 차이는 같다고 보고 둥근 BPM을 앞에
  if (Math.abs(a.meanErr - b.meanErr) >= 0.0005) return a.meanErr - b.meanErr
  const r = roundness(b.bpm) - roundness(a.bpm)
  if (r) return r
  return a.meanErr - b.meanErr || a.bpm - b.bpm
}

export function searchTempos(params: SearchParams): Evaluation[] {
  const { hits, grid, tol } = params
  if (hits.length === 0) return []
  const lo = Math.max(BPM_LIMIT_MIN, Math.min(params.bpmMin, params.bpmMax))
  const hi = Math.min(BPM_LIMIT_MAX, Math.max(params.bpmMin, params.bpmMax))
  const step = scanStep({ ...params, bpmMin: lo })
  const k0 = Math.ceil(lo / step - 1e-9)
  const k1 = Math.floor(hi / step + 1e-9)
  const decimals = step >= 1 ? 0 : Math.ceil(-Math.log10(step) - 1e-9)
  const fix = (v: number) => Number(v.toFixed(decimals))

  const sc = new Scanner(hits)
  const runMask = new Uint8Array(sc.n)
  const reps: Rep[] = []
  // 같은 히트를 맞히는 연속 구간의 대표: 가장 둥근 BPM, 같으면 오차가 작은 쪽
  let inRun = false
  let runStart = 0
  let repBpm = 0
  let repOff = 0
  let repRound = 0
  let repMean = 0
  let repOk = 0
  let repMust = 0
  const flush = () => {
    if (!inRun) return
    inRun = false
    reps.push({ bpm: repBpm, offset: repOff, ok: repOk, mustOk: repMust, meanErr: repMean })
    // 순위가 낮은 대표는 미리 버려 메모리를 아낀다
    if (reps.length > 4000) {
      reps.sort(compareEval)
      reps.length = 1000
    }
  }
  const sameMask = () => {
    for (let i = 0; i < sc.n; i++) if (runMask[i] !== sc.mask[i]) return false
    return true
  }

  for (let k = k0; k <= k1; k++) {
    const bpm = fix(k * step)
    const p = gridSeconds(bpm, grid)
    const offset = params.searchOffset ? sc.offset(p, tol) : 0
    sc.score(p, offset, tol)
    if (sc.ok === 0) {
      flush()
      continue
    }
    const mean = sc.sum / sc.ok
    const round = roundness(bpm)
    if (step >= 1 || !inRun || !sameMask() || bpm - runStart > PLATEAU_WIDTH) {
      flush()
      inRun = true
      runStart = bpm
      runMask.set(sc.mask)
    } else if (round < repRound || (round === repRound && mean >= repMean - 1e-12)) {
      continue
    }
    repBpm = bpm
    repOff = offset
    repRound = round
    repMean = mean
    repOk = sc.ok
    repMust = sc.mustOk
  }
  flush()

  reps.sort(compareEval)
  const out: Rep[] = []
  for (const e of reps) {
    if (out.some((o) => Math.abs(o.bpm - e.bpm) < NEAR_BPM)) continue
    out.push(e)
    if (out.length >= MAX_RESULTS) break
  }
  return out.map((r) => evaluate(hits, r.bpm, r.offset, grid, tol))
}

export interface Meter {
  num: number
  den: number
}

export const PPQ = 960

export interface BarPos {
  /** 1부터. 시작점 전이면 0 이하 */
  bar: number
  beat: number
  tick: number
}

/** 음악 시작점 기준 t초가 몇 마디 몇 박 몇 틱인지. 틱은 박 하나를 960×(4/분모)로 나눈 값 */
export function barPosition(t: number, bpm: number, offset: number, meter: Meter): BarPos {
  const beatTicks = Math.round((PPQ * 4) / meter.den)
  const barTicks = beatTicks * meter.num
  const ticks = Math.round(((t - offset) * bpm * PPQ) / 60)
  const bar = Math.floor(ticks / barTicks)
  const inBar = ticks - bar * barTicks
  const beat = Math.floor(inBar / beatTicks)
  return { bar: bar + 1, beat: beat + 1, tick: inBar - beat * beatTicks }
}

export function formatBarPos(p: BarPos): string {
  return `${p.bar}.${p.beat}.${p.tick}`
}

/** 마디 하나의 길이 (초) */
export const barSeconds = (bpm: number, meter: Meter) => (60 / bpm) * ((4 * meter.num) / meter.den)
