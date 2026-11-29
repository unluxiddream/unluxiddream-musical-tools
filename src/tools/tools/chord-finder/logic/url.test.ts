import { describe, expect, it } from 'vitest'
import { encodeNotes, parseNotesParam } from './url'

describe('주소로 음 받기 (?notes=)', () => {
  it('철자와 옥타브를 유지한다', () => {
    expect(parseNotesParam('C4.E4.Gs4')).toEqual([
      { midi: 60, name: { letter: 'C', acc: 0 } },
      { midi: 64, name: { letter: 'E', acc: 0 } },
      { midi: 68, name: { letter: 'G', acc: 1 } },
    ])
    expect(parseNotesParam('Bbb3')?.[0]).toEqual({ midi: 57, name: { letter: 'B', acc: -2 } })
  })
  it('잘못된 값이 하나라도 있으면 전체 무시', () => {
    expect(parseNotesParam('C4.X4')).toBeNull()
    expect(parseNotesParam('C9')).toBeNull()
    expect(parseNotesParam('')).toBeNull()
    expect(parseNotesParam(null)).toBeNull()
  })
  it('왕복', () => {
    const notes = [
      { letter: 'F', acc: 1, octave: 4 },
      { letter: 'B', acc: -1, octave: 4 },
    ] as const
    expect(encodeNotes(notes)).toBe('Fs4.Bb4')
    expect(parseNotesParam(encodeNotes(notes))?.map((n) => n.midi)).toEqual([66, 70])
  })
})
