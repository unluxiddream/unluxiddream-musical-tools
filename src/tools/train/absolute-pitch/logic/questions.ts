import { mod12 } from '../../../../music/pitch'
import { isBlack } from './names'
import { randomInt, type Rng } from '../../../../lib/random'
import type { Difficulty } from '../../../../quiz/types'

export type Timbre = 'piano' | 'sine'

export interface Level {
  /** 출제 범위 (MIDI, 양 끝 포함) */
  lo: number
  hi: number
  timbres: readonly Timbre[]
  /** 계이름(고정도)을 함께 표시 */
  solfege: boolean
  /** 흰건반 음만 낸다 */
  whiteOnly?: boolean
}

export const LEVELS: Record<Difficulty, Level> = {
  1: { lo: 60, hi: 72, timbres: ['piano'], solfege: true, whiteOnly: true }, // C4~C5, 흰건반만
  2: { lo: 55, hi: 79, timbres: ['piano'], solfege: true }, // G3~G5
  3: { lo: 48, hi: 84, timbres: ['piano'], solfege: false }, // C3~C6
  4: { lo: 43, hi: 91, timbres: ['piano', 'sine'], solfege: false }, // G2~G6
  5: { lo: 21, hi: 108, timbres: ['piano', 'sine'], solfege: false }, // 피아노 전 범위 A0~C8
}

/**
 * 사인파는 이 범위 안에서만 낸다 (C3~C6, 약 131~1047 Hz).
 * 더 낮으면 작은 스피커에서 잘 안 들리고, 더 높으면 귀에 거슬린다.
 */
export const SINE_LO = 48
export const SINE_HI = 84

export interface PitchQuestion {
  id: number
  midi: number
  pc: number
  timbre: Timbre
  difficulty: Difficulty
}

/** 음색별 실제 출제 범위 */
export function rangeFor(level: Level, timbre: Timbre): [number, number] {
  return timbre === 'sine' ? [Math.max(level.lo, SINE_LO), Math.min(level.hi, SINE_HI)] : [level.lo, level.hi]
}

/** 범위 안에서 음이름이 pc인 MIDI 번호들 */
export function midisOf(pc: number, lo: number, hi: number): number[] {
  const out: number[] = []
  for (let m = lo; m <= hi; m++) if (mod12(m) === pc) out.push(m)
  return out
}

let seq = 0

/**
 * 문제를 만든다.
 * 음색을 먼저 고르고(상·최상은 반반), 12음 중 음이름을 고른 뒤(바로 앞 문제와 같은 음이름은 피함),
 * 그 음이름이 범위 안에 있는 옥타브 중 하나를 고른다. 그래서 음이름이 고르게 나온다.
 */
export function makeQuestion(difficulty: Difficulty, rng: Rng, prev?: PitchQuestion): PitchQuestion {
  const level = LEVELS[difficulty]
  const timbre = level.timbres[randomInt(rng, 0, level.timbres.length - 1)]
  const [lo, hi] = rangeFor(level, timbre)
  const pcs = Array.from({ length: 12 }, (_, i) => i).filter((pc) => pc !== prev?.pc && !(level.whiteOnly && isBlack(pc)) && midisOf(pc, lo, hi).length > 0)
  const pc = pcs[randomInt(rng, 0, pcs.length - 1)]
  const options = midisOf(pc, lo, hi)
  const midi = options[randomInt(rng, 0, options.length - 1)]
  return { id: ++seq, midi, pc, timbre, difficulty }
}

/** 옥타브를 무시한 음이름 거리 (0~6반음). 예: B와 C는 1 */
export function pcDistance(a: number, b: number): number {
  const d = mod12(a - b)
  return Math.min(d, 12 - d)
}

export interface PitchAnswer {
  pc: number
  /** 문제 음이 처음 나온 때부터 답할 때까지 (ms) */
  time: number
}

export function gradePitch(q: PitchQuestion, a: PitchAnswer) {
  const error = pcDistance(q.pc, a.pc)
  return { correct: error === 0, error, time: a.time }
}
