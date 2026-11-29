import { describe, expect, it } from 'vitest'
import { pitchText, type PitchName } from '../pitch'
import { parseNotes, type ParseOptions } from './parse'

const base: ParseOptions = { naming: 'scientific', german: false, movableDo: null }
const names = (input: string, opts: Partial<ParseOptions> = {}) => {
  const r = parseNotes(input, { ...base, ...opts })
  return { notes: r.notes.map((n) => pitchText(n, 'scientific')).join(' '), errors: r.errors }
}
const ok = (input: string, opts: Partial<ParseOptions> = {}) => {
  const r = names(input, opts)
  expect(r.errors).toEqual([])
  return r.notes
}

describe('영어 음이름', () => {
  it('옥타브를 생략하면 가온 다 옥타브에서 위로 쌓는다', () => {
    expect(ok('C E A')).toBe('C4 E4 A4')
    expect(ok('A C E')).toBe('A4 C5 E5')
    expect(ok('C C')).toBe('C4 C5')
  })
  it('숫자를 쓰면 그대로', () => {
    expect(ok('C3 E4 A4')).toBe('C3 E4 A4')
    expect(ok('C3 E G')).toBe('C3 E3 G3')
  })
  it('쉼표, 대소문자, 임시표 기호', () => {
    expect(ok('c,e♭ , g')).toBe('C4 E♭4 G4')
    expect(ok('F# Bb')).toBe('F#4 B♭4')
    expect(ok('f♯ b♭')).toBe('F#4 B♭4')
  })
  it('겹임시표', () => {
    expect(ok('C## Ebb')).toBe('C##4 E♭♭5')
    expect(ok('bbb')).toBe('B♭♭4')
  })
  it('철자를 그대로 둔다', () => {
    expect(ok('G#')).toBe('G#4')
    expect(ok('Ab')).toBe('A♭4')
  })
  it('B#, C♭의 옥타브는 글자 기준', () => {
    const r = parseNotes('B#3 Cb4', base)
    expect(r.notes.map((n) => n.octave)).toEqual([3, 4])
  })
})

describe('독일식 음이름', () => {
  it('스위치를 켜면 B = B♭, H = B', () => {
    expect(ok('B', { german: true })).toBe('B♭4')
    expect(ok('H', { german: true })).toBe('B4')
    expect(ok('Cis Dis Fis Gis Ais', { german: true })).toBe('C#4 D#4 F#4 G#4 A#4')
    expect(ok('Des Es As Ges Ces Fes', { german: true })).toBe('D♭4 E♭4 A♭4 G♭5 C♭6 F♭6')
  })
  it('스위치를 끄면 B = B, 독일식 표기는 안내와 함께 오류', () => {
    expect(ok('B')).toBe('B4')
    const r = names('C Cis H')
    expect(r.errors.map((e) => [e.text, e.reason])).toEqual([
      ['Cis', 'german'],
      ['H', 'german'],
    ])
  })
})

describe('라틴 계이름', () => {
  it('do re mi fa sol la si, so, ti', () => {
    expect(ok('do re mi fa sol la si')).toBe('C4 D4 E4 F4 G4 A4 B4')
    expect(ok('so ti')).toBe('G4 B4')
  })
  it('기호, 낱말 임시표 (붙여 쓰기, 띄어 쓰기)', () => {
    expect(ok('do# mib')).toBe('C#4 E♭4')
    expect(ok('re bemolle, fa diesis')).toBe('D♭4 F#4')
    expect(ok('sidièse rébémol')).toBe('B#4 D♭5')
  })
})

describe('한국어', () => {
  it('음이름 다 라 마 바 사 가 나', () => {
    expect(ok('다 마 가')).toBe('C4 E4 A4')
    expect(ok('다 라 마 바 사 가 나')).toBe('C4 D4 E4 F4 G4 A4 B4')
  })
  it('올림, 내림, 겹올림, 겹내림 접두', () => {
    expect(ok('올림다')).toBe('C#4')
    expect(ok('내림나 겹올림바 겹내림마')).toBe('B♭4 F##5 E♭♭6')
  })
  it('계이름 도 레 미 파 솔 라 시 + 접미', () => {
    expect(ok('도 미 라')).toBe('C4 E4 A4')
    expect(ok('도# 시b')).toBe('C#4 B♭4')
  })
  it('"라" 하나만 쓰면 계이름(A), 다른 음이 음이름이면 음이름(D)', () => {
    expect(ok('라')).toBe('A4')
    expect(ok('다 라')).toBe('C4 D4')
    expect(ok('도 라')).toBe('C4 A4')
  })
})

describe('일본어', () => {
  it('음이름 ハ ニ ホ ヘ ト イ ロ + 嬰, 変', () => {
    expect(ok('ハ ホ イ')).toBe('C4 E4 A4')
    expect(ok('嬰ハ')).toBe('C#4')
    expect(ok('変ロ 重嬰ヘ')).toBe('B♭4 F##5')
  })
  it('계이름 가타카나, 히라가나', () => {
    expect(ok('ド ミ ラ')).toBe('C4 E4 A4')
    expect(ok('ど ふぁ そ#')).toBe('C4 F4 G#4')
  })
})

describe('이동도', () => {
  const G: PitchName = { letter: 'G', acc: 0 }
  it('G Major에서 켜면 도 미 솔 = G B D, 끄면 C E G', () => {
    expect(ok('도 미 솔', { movableDo: G })).toBe('G4 B4 D5')
    expect(ok('도 미 솔')).toBe('C4 E4 G4')
  })
  it('도 = 으뜸음, 장음계 음도 기준 (A minor의 미 = C#, 미b = C)', () => {
    const A: PitchName = { letter: 'A', acc: 0 }
    expect(ok('도 미 미b', { movableDo: A })).toBe('A4 C#5 C6')
  })
  it('음이름은 이동도의 영향을 받지 않는다', () => {
    expect(ok('C E G', { movableDo: G })).toBe('C4 E4 G4')
  })
})

describe('옥타브 이름 기준', () => {
  it('C3 기준이면 "C3"이 가온 다', () => {
    const r = parseNotes('C3', { ...base, naming: 'yamaha' })
    expect(r.notes[0].octave).toBe(4)
  })
})

describe('오류', () => {
  it('잘못된 부분만 위치와 함께', () => {
    const r = names('C X E? G')
    expect(r.notes).toBe('C4 G4')
    expect(r.errors.map((e) => [e.text, e.start, e.end, e.reason])).toEqual([
      ['X', 2, 3, 'unknown'],
      ['E?', 4, 6, 'unknown'],
    ])
  })
  it('88건반 밖은 범위 오류', () => {
    expect(names('C9').errors[0].reason).toBe('range')
    expect(names('G0').errors[0].reason).toBe('range')
  })
  it('중국어 표기는 지원하지 않는다', () => {
    expect(names('哆').errors[0].reason).toBe('unknown')
  })
})
