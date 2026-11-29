import { describe, expect, it } from 'vitest'
import { intervalNumber } from './labels'

describe('intervalNumber', () => {
  it('arabic은 숫자 그대로', () => {
    expect(intervalNumber(3, 'arabic')).toBe('3')
    expect(intervalNumber(10, 'arabic')).toBe('10')
  })
  it('ordinal은 영어 서수, 1도·8도는 이름', () => {
    expect(['1', '2', '3', '4', '8', '9', '11', '12', '13', '21', '22', '23'].map((n) => intervalNumber(Number(n), 'ordinal'))).toEqual([
      'unison', '2nd', '3rd', '4th', 'octave', '9th', '11th', '12th', '13th', '21st', '22nd', '23rd',
    ])
  })
  it('hanzi는 한자 숫자', () => {
    expect([1, 3, 8, 10, 11, 20, 22, 50].map((n) => intervalNumber(n, 'hanzi'))).toEqual([
      '一', '三', '八', '十', '十一', '二十', '二十二', '五十',
    ])
  })
})
