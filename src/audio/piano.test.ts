import { LAYERS } from 'smplr'
import { describe, expect, it } from 'vitest'
import { sharpSafeUrl } from './piano'

describe('피아노 샘플 주소', () => {
  it('#(%23)을 s로 바꾼다', () => {
    expect(sharpSafeUrl('/audio/piano/MF%20A%232.ogg')).toBe('/audio/piano/MF%20As2.ogg')
    expect(sharpSafeUrl('/audio/piano/Mf C#5.m4a')).toBe('/audio/piano/Mf Cs5.m4a')
    expect(sharpSafeUrl('/audio/piano/MF%20C3.ogg')).toBe('/audio/piano/MF%20C3.ogg')
  })
  it('MF 레이어의 모든 샘플 파일이 바꾼 이름으로 public에 있다 (ogg, m4a)', () => {
    // 파일을 불러오지 않고 이름만 얻는다
    const files = new Set(Object.keys(import.meta.glob('/public/audio/piano/*.{ogg,m4a}')).map((p) => p.split('/').pop()!))
    const mf = LAYERS.find((l) => l.name === 'MF')!
    const missing = mf.samples.flatMap(([, name]) => ['ogg', 'm4a'].map((ext) => `${sharpSafeUrl(String(name))}.${ext}`)).filter((f) => !files.has(f))
    expect(missing).toEqual([])
    expect(files.size).toBe(mf.samples.length * 2)
    expect([...files].some((f) => f.includes('#'))).toBe(false)
  })
})
