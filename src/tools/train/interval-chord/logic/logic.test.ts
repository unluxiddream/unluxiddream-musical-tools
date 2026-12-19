import { describe, expect, it } from 'vitest'
import { seededRng } from '../../../../lib/random'
import { nameText } from '../../../../music/pitch'
import { isBetter, type SetRecord } from '../../../../quiz/records'
import { DIFFICULTIES } from '../../../../quiz/types'
import { CHORD_GROUPS, GROUPS, INTERVAL_GROUPS, itemOf, ITEMS, POOLS, ROOT_LO, TOP_LIMIT, visibleGroups, type Mode } from './items'
import { errorOf, gradeIc, makeQuestion, rootName, spellItem } from './questions'

const MODES: Mode[] = ['interval', 'chord']

describe('답 목록', () => {
  it('음정 24개 (단순 12 + 복음정 12), 코드 20개', () => {
    expect(ITEMS.interval).toHaveLength(24)
    expect(INTERVAL_GROUPS.map((g) => g.items.length)).toEqual([12, 12])
    expect(ITEMS.chord).toHaveLength(20)
    expect(CHORD_GROUPS.map((g) => g.items.length)).toEqual([4, 6, 10])
  })

  it('단축키는 모드 안에서 겹치지 않고, 줄마다 키보드 줄을 따른다', () => {
    for (const m of MODES) {
      const codes = ITEMS[m].map((x) => x.code)
      expect(new Set(codes).size).toBe(codes.length)
    }
    expect(INTERVAL_GROUPS[0].items.map((x) => x.key).join(' ')).toBe('1 2 3 4 5 6 7 8 9 0 - =')
    expect(INTERVAL_GROUPS[1].items.map((x) => x.key).join(' ')).toBe('Q W E R T Y U I O P [ ]')
    expect(CHORD_GROUPS.map((g) => g.items.map((x) => x.key).join(''))).toEqual(['QWER', 'ASDFGH', 'ZXCVBNM,./'])
  })

  it('음정 id는 반음 수', () => {
    for (const it of ITEMS.interval) expect(it.semis).toEqual([0, Number(it.id)])
  })
})

describe('난이도별 출제 범위', () => {
  it('음정: 협화 7 → 단순 12 → 16 → 19 → 24', () => {
    expect(DIFFICULTIES.map((d) => POOLS.interval[d].length)).toEqual([7, 12, 16, 19, 24])
    expect(POOLS.interval[1]).toEqual(['3', '4', '5', '7', '8', '9', '12'])
  })

  it('코드: 장단 → 3화음 → +7화음 → +확장 8 → 전체 (섞어서)', () => {
    expect(POOLS.chord[1]).toEqual(['maj', 'min'])
    expect(POOLS.chord[2]).toEqual(['maj', 'min', 'dim', 'aug'])
    expect(POOLS.chord[3]).toEqual(['maj', 'min', 'dim', 'aug', 'M7', '7', 'm7', 'm7b5', 'dim7', 'mM7'])
    expect(POOLS.chord[4]).toHaveLength(18)
    expect(POOLS.chord[4]).not.toContain('7(♭9)')
    expect(POOLS.chord[5]).toHaveLength(20)
  })

  it('모든 출제 id는 답 목록에 있다', () => {
    for (const m of MODES) for (const d of DIFFICULTIES) for (const id of POOLS[m][d]) expect(() => itemOf(m, id)).not.toThrow()
  })
})

describe('문제 만들기', () => {
  it('근음 C3 이상, 맨 위 음 C6 이하, 기본형 밀집 배치', () => {
    const rng = seededRng(7)
    for (const m of MODES) {
      for (const d of DIFFICULTIES) {
        let prev
        for (let i = 0; i < 500; i++) {
          const q = makeQuestion(m, d, rng, prev)
          expect(POOLS[m][d]).toContain(q.answer)
          expect(q.root).toBeGreaterThanOrEqual(ROOT_LO)
          expect(q.root).toBeLessThanOrEqual(72)
          expect(q.midis[q.midis.length - 1]).toBeLessThanOrEqual(TOP_LIMIT)
          expect(q.midis).toEqual(itemOf(m, q.answer).semis.map((x) => q.root + x))
          if (prev) expect(prev.answer === q.answer && prev.root === q.root).toBe(false)
          prev = q
        }
      }
    }
  })

  it('범위 안의 답이 고르게 나온다', () => {
    const rng = seededRng(3)
    const count = new Map<string, number>()
    const N = 20000
    for (let i = 0; i < N; i++) {
      const q = makeQuestion('chord', 5, rng)
      count.set(q.answer, (count.get(q.answer) ?? 0) + 1)
    }
    expect(count.size).toBe(20)
    for (const n of count.values()) expect(Math.abs(n / N - 1 / 20)).toBeLessThan(0.01)
  })
})

describe('철자', () => {
  const spell = (m: Mode, rootMidi: number, id: string) => spellItem(rootName(rootMidi), itemOf(m, id)).map(nameText).join(' ')

  it('근음은 C D♭ D E♭ E F F# G A♭ A B♭ B로 고정', () => {
    expect(Array.from({ length: 12 }, (_, i) => nameText(rootName(60 + i))).join(' ')).toBe('C D♭ D E♭ E F F# G A♭ A B♭ B')
  })

  it('코드 구성음은 근음에서 음정대로 (겹임시표 그대로)', () => {
    expect(spell('chord', 63, 'm7')).toBe('E♭ G♭ B♭ D♭')
    expect(spell('chord', 66, 'dim7')).toBe('F# A C E♭')
    expect(spell('chord', 61, 'dim7')).toBe('D♭ F♭ A♭♭ C♭♭')
    expect(spell('chord', 71, 'aug')).toBe('B D# F##')
    expect(spell('chord', 62, '7(#9)')).toBe('D F# A C E#')
    expect(spell('chord', 60, '7(♭9)')).toBe('C E G B♭ D♭')
    expect(spell('chord', 60, 'sus4')).toBe('C F G')
    expect(spell('chord', 60, '6')).toBe('C E G A')
  })

  it('음정: 트라이톤은 증4도로, 복음정도 같은 방식', () => {
    expect(spell('interval', 60, '6')).toBe('C F#')
    expect(spell('interval', 70, '4')).toBe('B♭ D')
    expect(spell('interval', 61, '16')).toBe('D♭ F')
    expect(spell('interval', 66, '18')).toBe('F# B#')
    expect(spell('interval', 60, '24')).toBe('C C')
  })

  it('모든 답, 모든 근음에서 철자의 음높이가 맞다', () => {
    const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 } as const
    for (const m of MODES) {
      for (const it of ITEMS[m]) {
        for (let r = 60; r < 72; r++) {
          spellItem(rootName(r), it).forEach((p, i) => {
            expect((((LETTER_PC[p.letter] + p.acc - (r + it.semis[i])) % 12) + 12) % 12).toBe(0)
          })
        }
      }
    }
  })
})

describe('채점', () => {
  it('음정 오차 = 반음 차이', () => {
    expect(errorOf('interval', '4', '3')).toBe(1)
    expect(errorOf('interval', '4', '16')).toBe(12)
    expect(errorOf('interval', '7', '7')).toBe(0)
  })

  it('코드 오차 = 틀린 구성음 개수 (바꿔 들은 음은 1개)', () => {
    expect(errorOf('chord', 'M7', '7')).toBe(1)
    expect(errorOf('chord', 'maj', 'min')).toBe(1)
    expect(errorOf('chord', 'maj', 'dim')).toBe(2)
    expect(errorOf('chord', 'maj', '9')).toBe(2)
    expect(errorOf('chord', '9', 'add9')).toBe(1)
    expect(errorOf('chord', 'm7', 'm7')).toBe(0)
  })

  it('맞음/틀림과 반응 시간', () => {
    const q = makeQuestion('chord', 1, seededRng(1))
    expect(gradeIc(q, { id: q.answer, time: 1234 })).toEqual({
      correct: true,
      error: 0,
      time: 1234,
    })
    const other = q.answer === 'maj' ? 'min' : 'maj'
    expect(gradeIc(q, { id: other, time: 500 }).correct).toBe(false)
  })

  it('최고 기록: 정답 수 → 반응 시간 (오차는 비교하지 않음)', () => {
    const rec = (correct: number, meanError: number, meanTime: number): SetRecord => ({ correct, total: 10, meanError, meanTime, date: 0 })
    expect(isBetter(rec(8, 3, 1000), rec(8, 0, 2000), 'time')).toBe(true)
    expect(isBetter(rec(8, 0, 3000), rec(8, 3, 2000), 'time')).toBe(false)
    expect(isBetter(rec(9, 5, 9000), rec(8, 0, 1000), 'time')).toBe(true)
    // 기본 순서는 그대로
    expect(isBetter(rec(8, 3, 1000), rec(8, 0, 2000))).toBe(false)
  })
})

describe('화면 묶음', () => {
  it('GROUPS는 모드별 묶음', () => {
    expect(GROUPS.interval).toBe(INTERVAL_GROUPS)
    expect(GROUPS.chord).toBe(CHORD_GROUPS)
  })
})

describe('보이는 답 버튼', () => {
  const view = (m: Mode, d: 1 | 2 | 3 | 4 | 5) => visibleGroups(m, d).map((g) => `${g.id}:${g.items.map((it) => it.key).join('')}`)

  it('그 난이도에서 나오는 답만, 단축키는 그대로, 빈 묶음은 뺀다', () => {
    expect(view('chord', 1)).toEqual(['triad:QW'])
    expect(view('chord', 2)).toEqual(['triad:QWER'])
    expect(view('chord', 3)).toEqual(['triad:QWER', 'seventh:ASDFGH'])
    expect(view('chord', 4)).toEqual(['triad:QWER', 'seventh:ASDFGH', 'extended:ZXCVBNM,'])
    expect(view('interval', 1)).toEqual(['simple:345789='])
    expect(view('interval', 2)).toEqual(['simple:1234567890-='])
    expect(view('interval', 3)).toEqual(['simple:1234567890-=', 'compound:QWER'])
  })

  it('보이는 답 = 출제 범위', () => {
    for (const m of MODES)
      for (const d of DIFFICULTIES)
        expect(
          visibleGroups(m, d)
            .flatMap((g) => g.items.map((it) => it.id))
            .sort(),
        ).toEqual([...POOLS[m][d]].sort())
  })
})
