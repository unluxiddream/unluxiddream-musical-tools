import { describe, expect, it } from 'vitest'
import { DEFAULT_NOTATION, resolveNotation, sanitizeNotation } from './notation'

describe('공통 표기 설정 이전', () => {
  it('예전 코드 판별기 설정이 있으면 표기 값을 그대로 옮긴다', () => {
    const legacy = {
      tonicPc: 2,
      mode: 'dorian',
      notation: 'jazz',
      style: { maj7: '△7', minor: '-', halfDim: 'ø', dim: '°', aug: '+' },
      naming: 'yamaha',
      german: true,
      movable: true,
      keySound: false,
      sustain: true,
      midiDevice: 'x',
    }
    const r = resolveNotation(null, legacy, { naming: 'scientific' })
    expect(r.migrated).toBe(true)
    expect(r.value).toEqual({
      naming: 'yamaha',
      german: true,
      movable: true,
      style: { maj7: '△7', minor: '-', halfDim: 'ø', dim: '°', aug: '+' },
      notation: 'jazz',
    })
  })
  it('새 저장값이 있으면 예전 값은 보지 않는다', () => {
    const r = resolveNotation({ naming: 'scientific' }, { naming: 'yamaha', german: true }, null)
    expect(r.migrated).toBe(false)
    expect(r.value.naming).toBe('scientific')
    expect(r.value.german).toBe(false)
  })
  it('코드 판별기 설정이 없으면 주파수 변환의 옥타브 표기를 옮긴다', () => {
    const r = resolveNotation(null, null, { a4: 440, naming: 'yamaha' })
    expect(r).toEqual({ value: { ...DEFAULT_NOTATION, naming: 'yamaha' }, migrated: true })
  })
  it('아무것도 없으면 기본값', () => {
    expect(resolveNotation(null, null, null)).toEqual({ value: DEFAULT_NOTATION, migrated: false })
  })
  it('깨진 값은 기본값으로', () => {
    expect(sanitizeNotation({ naming: 'x', style: { maj7: 'Q' }, notation: 1 })).toEqual(DEFAULT_NOTATION)
  })
})
