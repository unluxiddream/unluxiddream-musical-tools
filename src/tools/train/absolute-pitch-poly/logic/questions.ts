import { randomInt, type Rng } from '../../../../lib/random'
import { mod12 } from '../../../../music/pitch'
import type { Difficulty } from '../../../../quiz/types'
import { isBlack } from '../../absolute-pitch/logic/names'
import { midisOf, pcDistance } from '../../absolute-pitch/logic/questions'

/**
 * 음 고르는 방식
 * - diatonic: 다장조 흰건반 화음 (2음은 3·4·5·6도, 3음은 3화음)
 * - majmin: 장·단3화음 (2음은 단2도를 뺀 간격)
 * - chords: 3화음 4종 + 7화음 (2음은 아무 간격)
 * - mixed: 화음 50% + 완전 무작위 50%
 * - random: 완전 무작위
 */
export type Method = 'diatonic' | 'majmin' | 'chords' | 'mixed' | 'random'

export interface PolyLevel {
  /** 출제 범위 (MIDI, 양 끝 포함) */
  lo: number
  hi: number
  /** 한 문제의 음 개수 (범위 안에서 고르게) */
  minNotes: number
  maxNotes: number
  method: Method
  /** 반음 붙은 음이름 쌍(단2도, 옥타브를 무시하므로 단9도 등도)을 뺀다 */
  noMinor2: boolean
  /** 계이름(고정도)을 함께 표시 */
  solfege: boolean
  whiteOnly?: boolean
}

export const LEVELS: Record<Difficulty, PolyLevel> = {
  1: { lo: 60, hi: 72, minNotes: 2, maxNotes: 3, method: 'diatonic', noMinor2: true, solfege: true, whiteOnly: true }, // C4~C5
  2: { lo: 55, hi: 79, minNotes: 2, maxNotes: 3, method: 'majmin', noMinor2: true, solfege: true }, // G3~G5
  3: { lo: 48, hi: 84, minNotes: 2, maxNotes: 4, method: 'chords', noMinor2: false, solfege: false }, // C3~C6
  4: { lo: 45, hi: 84, minNotes: 3, maxNotes: 4, method: 'mixed', noMinor2: false, solfege: false }, // A2~C6
  5: { lo: 40, hi: 96, minNotes: 3, maxNotes: 5, method: 'random', noMinor2: false, solfege: false }, // E2~C7
}

/** 가장 낮은 음과 가장 높은 음 사이 최대 간격 (두 옥타브) */
export const MAX_SPAN = 24
/** 이보다 낮은 음은 바로 위 음과 완전5도 이상 벌린다 (낮은 음역은 화음이 뭉개진다) */
export const LOW_LIMIT = 48
export const LOW_GAP = 7

export interface PolyQuestion {
  id: number
  /** 실제로 내는 음 (낮은 음부터) */
  midis: number[]
  /** 정답 음이름 (0~11, 작은 수부터) */
  pcs: number[]
  difficulty: Difficulty
}

const WHITE = [0, 2, 4, 5, 7, 9, 11]
const TRIADS = [
  [0, 4, 7], // 장
  [0, 3, 7], // 단
  [0, 3, 6], // 감
  [0, 4, 8], // 증
]
const SEVENTHS = [
  [0, 4, 7, 11], // 장7
  [0, 4, 7, 10], // 속7
  [0, 3, 7, 10], // 단7
  [0, 3, 6, 10], // 반감7
  [0, 3, 6, 9], // 감7
]

const pick = <T>(rng: Rng, xs: readonly T[]): T => xs[randomInt(rng, 0, xs.length - 1)]
const sortNum = (xs: number[]) => [...xs].sort((a, b) => a - b)
const transpose = (shape: readonly number[], root: number) => sortNum(shape.map((x) => mod12(x + root)))

export function hasMinor2(pcs: readonly number[]): boolean {
  return pcs.some((a, i) => pcs.some((b, j) => j > i && pcDistance(a, b) === 1))
}

/** 서로 다른 음이름 n개를 무작위로 */
function randomPcs(rng: Rng, n: number, pool: readonly number[]): number[] {
  const left = [...pool]
  const out: number[] = []
  while (out.length < n) out.push(left.splice(randomInt(rng, 0, left.length - 1), 1)[0])
  return sortNum(out)
}

function chordPcs(rng: Rng, n: number): number[] {
  if (n === 3) return transpose(pick(rng, TRIADS), randomInt(rng, 0, 11))
  if (n === 4) return transpose(pick(rng, SEVENTHS), randomInt(rng, 0, 11))
  return randomPcs(rng, n, ALL)
}

const ALL = Array.from({ length: 12 }, (_, i) => i)

/** 음 개수와 방식에 맞는 음이름 묶음 하나 (단2도 제한은 호출하는 쪽에서 거른다) */
function candidatePcs(rng: Rng, level: PolyLevel, n: number): number[] {
  switch (level.method) {
    case 'diatonic': {
      if (n === 3) {
        const i = randomInt(rng, 0, 6)
        return sortNum([WHITE[i], WHITE[(i + 2) % 7], WHITE[(i + 4) % 7]])
      }
      // 3·4·5·6도: 음이름으로는 3도(6도의 자리바꿈)와 4도(5도의 자리바꿈). 증4도(F–B)는 뺀다
      const pcs = randomPcs(rng, 2, WHITE)
      const d = pcDistance(pcs[0], pcs[1])
      return d >= 3 && d <= 5 ? pcs : []
    }
    case 'majmin':
      return n === 3 ? transpose(pick(rng, TRIADS.slice(0, 2)), randomInt(rng, 0, 11)) : randomPcs(rng, n, ALL)
    case 'chords':
      return chordPcs(rng, n)
    case 'mixed':
      return rng() < 0.5 ? chordPcs(rng, n) : randomPcs(rng, n, ALL)
    case 'random':
      return randomPcs(rng, n, ALL)
  }
}

/**
 * 음이름마다 옥타브를 골라 실제 음으로. 범위, 최대 간격, 낮은 음역 간격을 지킨다. 못 찾으면 null.
 * 두 옥타브 창을 범위 안에서 무작위로 놓고 그 안에서 고르므로, 넓은 범위에서도 음역이 고르게 나온다.
 */
export function voice(rng: Rng, pcs: readonly number[], lo: number, hi: number): number[] | null {
  for (let tries = 0; tries < 200; tries++) {
    const w = randomInt(rng, lo, Math.max(lo, hi - MAX_SPAN))
    const options = pcs.map((pc) => midisOf(pc, w, Math.min(hi, w + MAX_SPAN)))
    if (options.some((o) => o.length === 0)) continue
    const midis = sortNum(options.map((o) => pick(rng, o)))
    if (isVoicingOk(midis)) return midis
  }
  return null
}

export function isVoicingOk(midis: readonly number[]): boolean {
  if (midis[midis.length - 1] - midis[0] > MAX_SPAN) return false
  for (let i = 0; i + 1 < midis.length; i++) {
    if (midis[i] < LOW_LIMIT && midis[i + 1] - midis[i] < LOW_GAP) return false
  }
  return true
}

const sameSet = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((x, i) => x === b[i])

let seq = 0

/**
 * 문제를 만든다. 음 개수를 고르게 고르고, 방식대로 음이름 묶음을 만든 뒤 옥타브를 붙인다.
 * 단2도 제한, 흰건반 제한, 바로 앞 문제와 같은 음이름 묶음은 다시 뽑는다.
 */
export function makeQuestion(difficulty: Difficulty, rng: Rng, prev?: PolyQuestion): PolyQuestion {
  const level = LEVELS[difficulty]
  // 음 개수는 한 번만 고른다. 다시 뽑을 때마다 새로 고르면 잘 걸러지는 개수가 덜 나온다
  const n = randomInt(rng, level.minNotes, level.maxNotes)
  for (;;) {
    const pcs = candidatePcs(rng, level, n)
    if (pcs.length !== n) continue
    if (level.noMinor2 && hasMinor2(pcs)) continue
    if (level.whiteOnly && pcs.some(isBlack)) continue
    if (prev && sameSet(pcs, prev.pcs)) continue
    const midis = voice(rng, pcs, level.lo, level.hi)
    if (!midis) continue
    return { id: ++seq, midis, pcs, difficulty }
  }
}

export interface PolyAnswer {
  /** 고른 음이름 (0~11) */
  pcs: number[]
  /** 문제 소리가 처음 나온 때부터 제출까지 (ms) */
  time: number
}

/**
 * 채점. 오차 = 빠뜨린 음 + 잘못 고른 음.
 * 부분 점수 = (맞힌 음 − 잘못 고른 음) ÷ 정답 음 개수, 0 아래로는 내려가지 않는다.
 */
export function gradePoly(q: PolyQuestion, a: PolyAnswer) {
  const picked = new Set(a.pcs)
  const hits = q.pcs.filter((pc) => picked.has(pc)).length
  const missed = q.pcs.length - hits
  const extra = picked.size - hits
  const credit = Math.max(0, (hits - extra) / q.pcs.length)
  return { correct: missed === 0 && extra === 0, error: missed + extra, credit, missed, extra, time: a.time }
}

export type PolyGrade = ReturnType<typeof gradePoly>
