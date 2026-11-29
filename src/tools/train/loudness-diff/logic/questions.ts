import { uniform, type Rng } from '../../../../lib/random'
import type { Difficulty } from '../../../../quiz/types'

/** 난이도별 두 선택지 사이 간격 (dB) */
export const GAP_DB: Record<Difficulty, number> = { 1: 6, 2: 4, 3: 3, 4: 2, 5: 1 }

/** 선택지 값 범위와 단위 */
export const RANGE_DB = 9
export const STEP_DB = 0.5

/** 두 선택지가 모두 이 값보다 작으면(절댓값) 만들지 않는다 */
export const MIN_ABS_DB = 1

/** 0 dB(차이 없음) 함정이 나오는 난이도와 비율 */
export const TRAP_LEVELS: readonly Difficulty[] = [3, 4, 5]
export const TRAP_RATE = 0.2

/** 문제마다 원본 음량을 이 범위 안에서 무작위로 정한다 (이전 문제 음량을 기억해서 맞히는 것 방지) */
export const ORIGIN_JITTER_DB = 3

export interface LoudnessQuestion {
  id: number
  /** 화면 왼쪽, 오른쪽 선택지 (dB) */
  choices: readonly [number, number]
  /** 실제로 적용된 게인 (dB). choices 중 하나 */
  answer: number
  /** 이 문제의 원본 음량 (dB, 기준 레벨 대비) */
  originDb: number
  /** 0 dB 선택지가 들어 있는 함정 문제인지 */
  trap: boolean
}

export type Pair = readonly [number, number]

/** 0.5 단위 부동소수 오차 없이 다루려고 반 dB 단위 정수로 센다 */
const halves = (db: number) => Math.round(db / STEP_DB)
const fromHalves = (h: number) => h * STEP_DB

/** 함정이 아닌 문제에 쓸 수 있는 (낮은 값, 높은 값) 쌍. 0은 넣지 않는다 */
export function regularPairs(gap: number): Pair[] {
  const g = halves(gap)
  const lo = halves(-RANGE_DB)
  const hi = halves(RANGE_DB)
  const out: Pair[] = []
  for (let a = lo; a + g <= hi; a++) {
    const b = a + g
    if (a === 0 || b === 0) continue
    const x = fromHalves(a)
    const y = fromHalves(b)
    if (Math.abs(x) < MIN_ABS_DB && Math.abs(y) < MIN_ABS_DB) continue
    out.push([x, y])
  }
  return out
}

/** 0 dB 함정 쌍. 한쪽이 0 dB */
export function trapPairs(gap: number): Pair[] {
  return [
    [0, gap],
    [-gap, 0],
  ]
}

export function samePair(a: Pair, b: Pair): boolean {
  const [a0, a1] = a[0] <= a[1] ? a : [a[1], a[0]]
  const [b0, b1] = b[0] <= b[1] ? b : [b[1], b[0]]
  return a0 === b0 && a1 === b1
}

function pick<T>(rng: Rng, list: readonly T[]): T {
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))]
}

let seq = 0

/**
 * 문제를 만든다. prev가 있으면 바로 앞 문제와 같은 선택지 쌍을 피한다.
 * 같은 rng 순서면 같은 문제가 나온다 (id 제외).
 */
export function makeQuestion(difficulty: Difficulty, rng: Rng, prev?: LoudnessQuestion): LoudnessQuestion {
  const gap = GAP_DB[difficulty]
  const trap = TRAP_LEVELS.includes(difficulty) && rng() < TRAP_RATE
  const pool = (trap ? trapPairs(gap) : regularPairs(gap)).filter((p) => !prev || !samePair(p, prev.choices))
  const pair = pick(rng, pool)
  const choices: Pair = rng() < 0.5 ? [pair[0], pair[1]] : [pair[1], pair[0]]
  const answer = choices[rng() < 0.5 ? 0 : 1]
  const originDb = uniform(rng, -ORIGIN_JITTER_DB, ORIGIN_JITTER_DB)
  return { id: ++seq, choices, answer, originDb, trap }
}

export type Side = 'A' | 'D'

/** 지금 들려줄 음량 (기준 레벨 대비 dB). A = 원본, D = 원본 + 적용 게인 */
export function sideLevelDb(originDb: number, gainDb: number, side: Side): number {
  return side === 'A' ? originDb : originDb + gainDb
}
