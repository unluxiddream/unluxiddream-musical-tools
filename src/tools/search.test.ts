import { describe, expect, it } from 'vitest'
import { DICTIONARIES } from '../i18n'
import { TOOLS } from './registry'
import { hasQuery, normalize, searchItems, searchTools } from './search'

const ids = (q: string, lang: 'ko' | 'en' | 'ja' | 'zh' = 'ko') =>
  searchTools(TOOLS, q, lang, DICTIONARIES[lang], DICTIONARIES.ko).map((t) => t.id)

describe('normalize', () => {
  it('대소문자, 띄어쓰기, 기호를 무시한다', () => {
    expect(normalize('  Room  Acoustics ')).toBe('roomacoustics')
    expect(normalize('A/B')).toBe('ab')
    expect(normalize('BPM ↔ ms')).toBe('bpmms')
    expect(normalize('음정, 코드')).toBe('음정코드')
  })
  it('전각 영숫자를 반각으로 맞춘다', () => {
    expect(normalize('ＬＵＦＳ')).toBe('lufs')
  })
})

describe('searchItems', () => {
  const items = [
    { name: 'Alpha Tool', tags: ['one'] },
    { name: 'Beta', tags: ['Two Words'] },
  ]
  const f = (i: (typeof items)[number]) => [i.name, ...i.tags]

  it('이름, 태그 부분 일치', () => {
    expect(searchItems(items, 'alpha', f)).toEqual([items[0]])
    expect(searchItems(items, 'two', f)).toEqual([items[1]])
  })
  it('대소문자, 띄어쓰기 무시', () => {
    expect(searchItems(items, 'ALPHATOOL', f)).toEqual([items[0]])
    expect(searchItems(items, 'two words', f)).toEqual([items[1]])
    expect(searchItems(items, 'twowords', f)).toEqual([items[1]])
  })
  it('결과 없음, 빈 검색어', () => {
    expect(searchItems(items, 'gamma', f)).toEqual([])
    expect(searchItems(items, '   ', f)).toEqual([])
    expect(hasQuery('  , ')).toBe(false)
    expect(hasQuery(' a ')).toBe(true)
  })
})

describe('searchTools', () => {
  it('툴 이름으로 찾는다', () => {
    expect(ids('메트로놈')).toEqual(['metronome'])
    expect(ids('주파수 찾기')).toEqual(['frequency'])
  })

  it('설명으로 찾는다', () => {
    expect(ids('L100')).toEqual(['panning'])
  })

  it('태그로 찾는다 (여러 툴, 레지스트리 순서)', () => {
    expect(ids('LUFS')).toEqual(['loudness-meter'])
    expect(ids('폴리리듬')).toEqual(['metronome'])
    expect(ids('오케스트레이션')).toEqual(['timbre', 'instrument-range', 'string-position', 'wind-fingering'])
  })

  it('대소문자, 띄어쓰기를 무시한다', () => {
    expect(ids('lufs')).toEqual(['loudness-meter'])
    expect(ids('룸어쿠스틱')).toEqual(['room-modes'])
    expect(ids('병행 5도')).toEqual(['voice-leading'])
    expect(ids('a/b')).toEqual(ids('AB'))
  })

  it('다른 언어 화면: 현재 언어 이름, 태그 번역, 한국어 태그 모두로 찾는다', () => {
    expect(ids('metronome', 'en')).toEqual(['metronome'])
    expect(ids('delay', 'en')).toEqual(['bpm-ms'])
    expect(ids('딜레이', 'en')).toEqual(['bpm-ms'])
    expect(ids('메트로놈', 'en')).toEqual(['metronome'])
    expect(ids('ディレイ', 'ja')).toEqual(['bpm-ms'])
    expect(ids('延迟', 'zh')).toEqual(['bpm-ms'])
  })

  it('결과가 없으면 빈 배열', () => {
    expect(ids('존재하지않는툴')).toEqual([])
    expect(ids('zzzz', 'en')).toEqual([])
  })
})
