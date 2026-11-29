import { describe, expect, it } from 'vitest'
import type { PitchName } from '../../../../music/pitch'
import { playOrder } from '../components/useScalePlayer'
import { SCALE_BY_ID } from '../data/scales'
import { searchScales } from './search'
import { placeScale, spellScale } from './spell'
import { accidentals } from './staff'

const N = (letter: PitchName['letter'], acc = 0): PitchName => ({ letter, acc })

describe('추가: 오선보 임시표', () => {
  it('조표 없이 임시표, 같은 글자가 제자리로 돌아오면 제자리표', () => {
    // C 메이저 비밥: C D E F G G# A B C → G# 다음 A는 그대로, 같은 글자 반복 없음
    const bebop = placeScale(spellScale(SCALE_BY_ID.get('bebop-major')!, N('C')))
    expect(accidentals(bebop)).toEqual([null, null, null, null, null, '#', null, null, null])
    // C 단 블루스: C E♭ F G♭ G B♭ C → G♭ 다음 G에 제자리표
    const blues = placeScale(spellScale(SCALE_BY_ID.get('minor-blues')!, N('C')))
    expect(accidentals(blues)).toEqual([null, 'b', null, 'b', 'n', 'b', null])
    // F# 장조는 모든 임시표를 적는다
    const fs = placeScale(spellScale(SCALE_BY_ID.get('major')!, N('F', 1)))
    expect(accidentals(fs)).toEqual(['#', '#', '#', null, '#', '#', '#', '#'])
  })
})

describe('추가: 스케일 이름 검색', () => {
  it('한국어, 영어, 다른 이름, ♭/b 표기', () => {
    expect(searchScales('도리안').map((s) => s.id)).toContain('dorian')
    expect(searchScales('DORIAN').map((s) => s.id)).toEqual(expect.arrayContaining(['dorian', 'dorian-sharp4', 'dorian-b2', 'bebop-dorian']))
    expect(searchScales('슈퍼 로크리안').map((s) => s.id)).toEqual(['altered'])
    expect(searchScales('dorian b2').map((s) => s.id)).toContain('dorian-b2')
    expect(searchScales('도리안 ♭2').map((s) => s.id)).toContain('dorian-b2')
    expect(searchScales('  ')).toEqual([])
  })
})

describe('추가: 재생 순서', () => {
  it('상행, 하행, 상하행 (반복이면 맨 아래 음을 두 번 내지 않음)', () => {
    expect(playOrder(4, 'up', false)).toEqual([0, 1, 2, 3])
    expect(playOrder(4, 'down', false)).toEqual([3, 2, 1, 0])
    expect(playOrder(4, 'updown', false)).toEqual([0, 1, 2, 3, 2, 1, 0])
    expect(playOrder(4, 'updown', true)).toEqual([0, 1, 2, 3, 2, 1])
  })
})
