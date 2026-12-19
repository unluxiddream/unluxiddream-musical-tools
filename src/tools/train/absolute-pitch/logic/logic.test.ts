import { describe, expect, it } from 'vitest'
import { seededRng } from '../../../../lib/random'
import { mod12 } from '../../../../music/pitch'
import { isBetter } from '../../../../quiz/records'
import { formatSeconds, summarize } from '../../../../quiz/summary'
import { DIFFICULTIES, type Difficulty } from '../../../../quiz/types'
import { en } from '../../../../i18n/en'
import { ja } from '../../../../i18n/ja'
import { ko } from '../../../../i18n/ko'
import { zh } from '../../../../i18n/zh'
import { pcLabel, pcName, solfegeName } from './names'
import { gradePitch, LEVELS, makeQuestion, pcDistance, SINE_HI, SINE_LO, type PitchQuestion } from './questions'

const N = 3000

function generate(d: Difficulty, seed: number): PitchQuestion[] {
  const rng = seededRng(seed)
  const out: PitchQuestion[] = []
  let prev: PitchQuestion | undefined
  for (let i = 0; i < N; i++) {
    prev = makeQuestion(d, rng, prev)
    out.push(prev)
  }
  return out
}

describe.each(DIFFICULTIES)('출제, 난이도 %i', (d) => {
  const qs = generate(d, 500 + d)
  const level = LEVELS[d]

  it('모든 음이 난이도 범위 안이고, 음이름(pc)이 MIDI와 맞다', () => {
    for (const q of qs) {
      expect(q.midi).toBeGreaterThanOrEqual(level.lo)
      expect(q.midi).toBeLessThanOrEqual(level.hi)
      expect(q.pc).toBe(mod12(q.midi))
    }
  })

  it('음색: 최하~중은 피아노만, 상·최상은 피아노와 사인파가 반반 (45~55%)', () => {
    const sine = qs.filter((q) => q.timbre === 'sine').length / N
    if (d <= 3) expect(sine).toBe(0)
    else {
      expect(sine).toBeGreaterThan(0.45)
      expect(sine).toBeLessThan(0.55)
    }
  })

  it('사인파 문제는 C3~C6 안에서만', () => {
    for (const q of qs.filter((x) => x.timbre === 'sine')) {
      expect(q.midi).toBeGreaterThanOrEqual(SINE_LO)
      expect(q.midi).toBeLessThanOrEqual(SINE_HI)
    }
  })

  it('같은 음이름이 연속으로 나오지 않는다', () => {
    for (let i = 1; i < qs.length; i++) expect(qs[i].pc).not.toBe(qs[i - 1].pc)
  })

  it('출제 음이름이 고르게 나온다 (최하는 흰건반 7음, 나머지는 12음, 각 ± 2%)', () => {
    const pcs = d === 1 ? [0, 2, 4, 5, 7, 9, 11] : Array.from({ length: 12 }, (_, i) => i)
    const count = new Array(12).fill(0)
    for (const q of qs) count[q.pc]++
    for (let pc = 0; pc < 12; pc++) {
      if (pcs.includes(pc)) expect(Math.abs(count[pc] / N - 1 / pcs.length)).toBeLessThan(0.02)
      else expect(count[pc]).toBe(0)
    }
  })
})

describe('출제 범위', () => {
  it('난이도별 범위', () => {
    expect([LEVELS[1].lo, LEVELS[1].hi]).toEqual([60, 72]) // C4~C5
    expect([LEVELS[2].lo, LEVELS[2].hi]).toEqual([55, 79]) // G3~G5
    expect([LEVELS[3].lo, LEVELS[3].hi]).toEqual([48, 84]) // C3~C6
    expect([LEVELS[4].lo, LEVELS[4].hi]).toEqual([43, 91]) // G2~G6
    expect([LEVELS[5].lo, LEVELS[5].hi]).toEqual([21, 108]) // A0~C8
  })

  it('계이름은 최하, 하에서만', () => {
    expect(DIFFICULTIES.filter((d) => LEVELS[d].solfege)).toEqual([1, 2])
  })
})

describe('채점', () => {
  it('옥타브를 무시한 음이름 거리 (0~6반음)', () => {
    expect(pcDistance(0, 0)).toBe(0)
    expect(pcDistance(11, 0)).toBe(1)
    expect(pcDistance(0, 11)).toBe(1)
    expect(pcDistance(0, 6)).toBe(6)
    expect(pcDistance(2, 9)).toBe(5)
  })

  it('음이름이 같으면 옥타브가 달라도 정답, 오차와 반응 시간을 넣는다', () => {
    const q: PitchQuestion = { id: 1, midi: 66, pc: 6, timbre: 'piano', difficulty: 1 }
    expect(gradePitch(q, { pc: 6, time: 1200 })).toEqual({ correct: true, error: 0, time: 1200 })
    expect(gradePitch(q, { pc: 7, time: 800 })).toEqual({ correct: false, error: 1, time: 800 })
  })

  it('세트 평균 반응 시간, 기록 비교는 맞힌 개수 → 평균 오차 → 평균 시간', () => {
    const s = summarize([
      { correct: true, error: 0, time: 1000 },
      { correct: false, error: 2, time: 3000 },
    ])
    expect(s.meanTime).toBe(2000)
    expect(formatSeconds(2340)).toBe('2.3')
    const rec = (correct: number, meanError: number, meanTime?: number) => ({ correct, total: 10, meanError, meanTime, date: 0 })
    expect(isBetter(rec(8, 0.5, 9000), rec(8, 0.6, 1000))).toBe(true)
    expect(isBetter(rec(8, 0.5, 1000), rec(8, 0.5, 2000))).toBe(true)
    expect(isBetter(rec(8, 0.5, 3000), rec(8, 0.5, 2000))).toBe(false)
    expect(isBetter(rec(9, 3, 9000), rec(8, 0, 1000))).toBe(true)
  })

  it('반응 시간이 없는 툴은 평균 시간이 없다', () => {
    expect(summarize([{ correct: true, error: 0 }]).meanTime).toBeUndefined()
  })
})

describe('표기', () => {
  it('검은건반은 ♯으로만', () => {
    expect([1, 3, 6, 8, 10].map(pcName)).toEqual(['C♯', 'D♯', 'F♯', 'G♯', 'A♯'])
  })

  it('계이름(고정도)을 붙인다', () => {
    const syl = ko.absolutePitch.solfege
    expect(pcLabel(6, syl)).toBe('F♯ (파♯)')
    expect(pcLabel(0, syl)).toBe('C (도)')
    expect(pcLabel(11, null)).toBe('B')
  })

  it('언어별 계이름, 검은건반은 아래 흰건반 + ♯', () => {
    const all = (syl: readonly string[]) => Array.from({ length: 12 }, (_, pc) => solfegeName(pc, syl)).join(' ')
    expect(all(ko.absolutePitch.solfege)).toBe('도 도♯ 레 레♯ 미 파 파♯ 솔 솔♯ 라 라♯ 시')
    expect(all(en.absolutePitch.solfege)).toBe('Do Do♯ Re Re♯ Mi Fa Fa♯ Sol Sol♯ La La♯ Ti')
    expect(all(ja.absolutePitch.solfege)).toBe('ド ド♯ レ レ♯ ミ ファ ファ♯ ソ ソ♯ ラ ラ♯ シ')
    expect(all(zh.absolutePitch.solfege)).toBe('do do♯ re re♯ mi fa fa♯ sol sol♯ la la♯ si')
  })
})
