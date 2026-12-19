import { randomInt, type Rng } from '../../../../lib/random'
import { LETTER_PC, LETTERS, mod12, type PitchName } from '../../../../music/pitch'
import type { Difficulty, Grade } from '../../../../quiz/types'
import { itemOf, POOLS, ROOT_HI, ROOT_LO, TOP_LIMIT, type Item, type Mode } from './items'

export interface IcQuestion {
  id: number
  mode: Mode
  /** 정답 Item id */
  answer: string
  /** 근음 (MIDI) */
  root: number
  /** 실제로 내는 음 (낮은 음부터) */
  midis: number[]
  difficulty: Difficulty
}

export interface IcAnswer {
  id: string
  /** 처음 들려준 때부터 제출까지 (ms) */
  time: number
}

export type IcGrade = Grade & { time: number }

/** 근음 철자는 고정한다 */
const ROOT_NAMES: readonly PitchName[] = [
  { letter: 'C', acc: 0 },
  { letter: 'D', acc: -1 },
  { letter: 'D', acc: 0 },
  { letter: 'E', acc: -1 },
  { letter: 'E', acc: 0 },
  { letter: 'F', acc: 0 },
  { letter: 'F', acc: 1 },
  { letter: 'G', acc: 0 },
  { letter: 'A', acc: -1 },
  { letter: 'A', acc: 0 },
  { letter: 'B', acc: -1 },
  { letter: 'B', acc: 0 },
]

export function rootName(midi: number): PitchName {
  return ROOT_NAMES[mod12(midi)]
}

/** 근음에서 음정대로 적은 구성음 (겹올림표, 겹내림표도 그대로) */
export function spellItem(root: PitchName, item: Item): PitchName[] {
  const ri = LETTERS.indexOf(root.letter)
  const rootPc = LETTER_PC[root.letter] + root.acc
  return item.semis.map((semi, i) => {
    const letter = LETTERS[(ri + item.steps[i]) % 7]
    // 글자만으로 올라간 반음 수와 실제 반음 수의 차이가 임시표
    const natural = LETTER_PC[letter] - rootPc
    const acc = semi - natural
    return { letter, acc: acc - 12 * Math.round(acc / 12) }
  })
}

/** 맨 위 음이 TOP_LIMIT을 넘지 않는 근음 범위 */
export function rootRange(item: Item): [number, number] {
  const top = item.semis[item.semis.length - 1]
  return [ROOT_LO, Math.min(ROOT_HI, TOP_LIMIT - top)]
}

let seq = 0

export function makeQuestion(mode: Mode, difficulty: Difficulty, rng: Rng, prev?: IcQuestion): IcQuestion {
  const pool = POOLS[mode][difficulty]
  for (;;) {
    const answer = pool[randomInt(rng, 0, pool.length - 1)]
    const item = itemOf(mode, answer)
    const [lo, hi] = rootRange(item)
    const root = randomInt(rng, lo, hi)
    // 바로 앞 문제와 똑같은 소리는 다시 내지 않는다
    if (prev && prev.answer === answer && prev.root === root) continue
    return {
      id: ++seq,
      mode,
      answer,
      root,
      midis: item.semis.map((s) => root + s),
      difficulty,
    }
  }
}

/** 근음 기준 음이름 집합 (옥타브 무시) */
const pcSet = (item: Item) => new Set(item.semis.map(mod12))

/**
 * 오차
 * - 음정: 고른 답과 정답의 반음 차이
 * - 코드: 근음 기준으로 틀린 구성음 개수 (옥타브 무시).
 *   한 음을 다른 음으로 바꿔 들은 것(maj7 ↔ 7)은 1개로 센다: 빠진 음과 더 고른 음 중 많은 쪽
 */
export function errorOf(mode: Mode, answer: string, pick: string): number {
  const a = itemOf(mode, answer)
  const p = itemOf(mode, pick)
  if (mode === 'interval') return Math.abs(a.semis[1] - p.semis[1])
  const sa = pcSet(a)
  const sp = pcSet(p)
  let missed = 0
  let extra = 0
  for (const x of sa) if (!sp.has(x)) missed++
  for (const x of sp) if (!sa.has(x)) extra++
  return Math.max(missed, extra)
}

export function gradeIc(q: IcQuestion, a: IcAnswer): IcGrade {
  return {
    correct: a.id === q.answer,
    error: errorOf(q.mode, q.answer, a.id),
    time: a.time,
  }
}
