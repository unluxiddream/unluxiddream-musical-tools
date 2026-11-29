import { describe, expect, it } from 'vitest'
import { seededRng } from '../../../../lib/random'
import { makeLoopingPink } from './source'

/** 제자리 radix-2 FFT */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j], re[i]]
      ;[im[i], im[j]] = [im[j], im[i]]
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k)
        const wi = Math.sin(ang * k)
        const ur = re[i + k]
        const ui = im[i + k]
        const vr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi
        const vi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr
        re[i + k] = ur + vr
        im[i + k] = ui + vi
        re[i + k + len / 2] = ur - vr
        im[i + k + len / 2] = ui - vi
      }
    }
  }
}

/** Welch 방식 평균 파워 스펙트럼 (Hann 창, 50% 겹침) */
function welch(x: Float32Array, size: number): Float64Array {
  const psd = new Float64Array(size / 2)
  const win = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size))
  let count = 0
  for (let start = 0; start + size <= x.length; start += size / 2) {
    const re = new Float64Array(size)
    const im = new Float64Array(size)
    for (let i = 0; i < size; i++) re[i] = x[start + i] * win[i]
    fft(re, im)
    for (let k = 0; k < size / 2; k++) psd[k] += re[k] * re[k] + im[k] * im[k]
    count++
  }
  return psd.map((v) => v / count)
}

describe('핑크노이즈 스펙트럼', () => {
  it('100 Hz ~ 10 kHz에서 기울기가 −3 dB/oct, 1/3옥타브 대역마다 ±1 dB 이내', () => {
    for (const sr of [44100, 48000]) {
      const size = 8192
      const x = makeLoopingPink(1 << 21, Math.floor(sr * 0.05), seededRng(11))
      const psd = welch(x, size)
      const binHz = sr / size
      // 1/3옥타브 대역의 평균 밀도 (dB)
      const bands: { oct: number; db: number }[] = []
      for (let i = 0; ; i++) {
        const fc = 100 * Math.pow(2, i / 3)
        if (fc > 10000) break
        const lo = Math.ceil((fc / Math.pow(2, 1 / 6)) / binHz)
        const hi = Math.floor((fc * Math.pow(2, 1 / 6)) / binHz)
        let sum = 0
        for (let k = lo; k <= hi; k++) sum += psd[k]
        bands.push({ oct: Math.log2(fc / 100), db: 10 * Math.log10(sum / (hi - lo + 1)) })
      }
      // 기울기 −3 dB/oct인 직선에 맞춘 뒤 (절편만 맞춤) 대역별 차이
      const offset = bands.reduce((s, b) => s + b.db + 3 * b.oct, 0) / bands.length
      for (const b of bands) expect(Math.abs(b.db - (offset - 3 * b.oct))).toBeLessThan(1)
      // 최소제곱 기울기도 −3 ± 0.2 dB/oct
      const mx = bands.reduce((s, b) => s + b.oct, 0) / bands.length
      const my = bands.reduce((s, b) => s + b.db, 0) / bands.length
      const slope = bands.reduce((s, b) => s + (b.oct - mx) * (b.db - my), 0) / bands.reduce((s, b) => s + (b.oct - mx) ** 2, 0)
      expect(Math.abs(slope + 3)).toBeLessThan(0.2)
    }
  })
})
