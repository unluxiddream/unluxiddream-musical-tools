import { describe, expect, it } from 'vitest'
import { barPosition, bestOffset, evaluate, formatBarPos, gridSeconds, roundness, scanStep, searchTempos, type HitInput } from './search'
import { defaultSettings, parsePaste, sanitizeSettings, toDelimited } from './settings'
import { formatTime, framesToTc, getFrameRate, parseTc, parseTime, secToTc, tcToFrames } from './timecode'

const fr = getFrameRate

describe('타임코드', () => {
  it('논드롭 프레임', () => {
    expect(tcToFrames({ h: 0, m: 0, s: 1, f: 0 }, fr('24'))).toBe(24)
    expect(tcToFrames({ h: 1, m: 0, s: 0, f: 0 }, fr('25'))).toBe(90000)
    expect(tcToFrames({ h: 0, m: 0, s: 0, f: 24 }, fr('24'))).toBeNull()
  })

  it('29.97 드롭 프레임: 1분마다 2프레임, 10분마다는 건너뛰지 않음', () => {
    const d = fr('29.97df')
    expect(tcToFrames({ h: 0, m: 1, s: 0, f: 2 }, d)).toBe(1800)
    expect(tcToFrames({ h: 0, m: 1, s: 0, f: 0 }, d)).toBeNull()
    expect(tcToFrames({ h: 0, m: 10, s: 0, f: 0 }, d)).toBe(17982)
    expect(tcToFrames({ h: 1, m: 0, s: 0, f: 0 }, d)).toBe(107892)
  })

  it('59.94 드롭 프레임은 1분마다 4프레임', () => {
    const d = fr('59.94df')
    expect(tcToFrames({ h: 0, m: 1, s: 0, f: 4 }, d)).toBe(3600)
    expect(tcToFrames({ h: 0, m: 1, s: 0, f: 3 }, d)).toBeNull()
  })

  it('프레임 → 타임코드 → 프레임이 되돌아온다', () => {
    for (const id of ['23.976', '24', '25', '29.97df', '29.97', '30', '50', '59.94df', '59.94', '60'] as const) {
      const r = fr(id)
      for (const n of [0, 1, 1799, 1800, 1801, 17981, 17982, 17983, 107891, 107892, 123456]) {
        const tc = framesToTc(n, r)
        expect(tcToFrames(tc, r), `${id} ${n}`).toBe(n)
      }
    }
  })

  it('입력 읽기', () => {
    expect(parseTc('01:02:03:04')).toEqual({ h: 1, m: 2, s: 3, f: 4 })
    expect(parseTc('02:03;04')).toEqual({ h: 0, m: 2, s: 3, f: 4 })
    expect(parseTc('3:4')).toEqual({ h: 0, m: 0, s: 3, f: 4 })
    expect(parseTc('abc')).toBeNull()
    expect(parseTc('12')).toBeNull()
    expect(parseTime('00:00:01:12', 'tc', fr('24'))).toBeCloseTo(1.5)
    expect(parseTime('1.25', 'sec', fr('24'))).toBe(1.25)
    expect(parseTime('1250', 'ms', fr('24'))).toBe(1.25)
    expect(parseTime('-1', 'sec', fr('24'))).toBeNull()
    // 23.976은 타임코드 1초 = 실제 1.001초
    expect(parseTime('00:00:01:00', 'tc', fr('23.976'))).toBeCloseTo(1.001)
  })

  it('형식 바꾸기', () => {
    expect(formatTime(1.5, 'tc', fr('24'))).toBe('00:00:01:12')
    expect(formatTime(60.06, 'tc', fr('29.97df'))).toBe('00:01:00;02')
    expect(formatTime(1.23456, 'sec', fr('24'))).toBe('1.235')
    expect(formatTime(1.23456, 'ms', fr('24'))).toBe('1234.6')
    expect(secToTc(1.49, fr('24'))).toBe('00:00:01:11')
  })
})

const hitsAt = (bpm: number, beats: number[], must = false): HitInput[] => beats.map((b) => ({ t: (b * 60) / bpm, must }))

describe('평가', () => {
  it('격자에 딱 맞으면 오차 0', () => {
    const e = evaluate(hitsAt(120, [4, 9.5, 17]), 120, 0, '8', 0.01)
    expect(e.ok).toBe(3)
    expect(e.meanErr).toBeCloseTo(0)
  })

  it('8분음표 격자에서 반 박은 맞지만 4분음표 격자에서는 틀림', () => {
    const hits = hitsAt(120, [9.5])
    expect(evaluate(hits, 120, 0, '8', 0.01).ok).toBe(1)
    expect(evaluate(hits, 120, 0, '4', 0.01).ok).toBe(0)
    expect(evaluate(hitsAt(120, [1 / 3]), 120, 0, '8t', 0.001).ok).toBe(1)
  })

  it('오차 부호: 히트가 격자보다 늦으면 양수', () => {
    const e = evaluate([{ t: 0.51, must: false }], 120, 0, '4', 0.05)
    expect(e.hits[0].err).toBeCloseTo(0.01)
  })

  it('격자 길이', () => {
    expect(gridSeconds(120, '4')).toBeCloseTo(0.5)
    expect(gridSeconds(120, '16')).toBeCloseTo(0.125)
  })
})

describe('시작점 찾기', () => {
  it('모든 히트가 같은 만큼 늦으면 그만큼 옮긴다', () => {
    const hits = hitsAt(100, [3, 7, 12]).map((h) => ({ ...h, t: h.t + 0.13 }))
    const o = bestOffset(hits, 100, '4', 0.02)
    expect(o).toBeCloseTo(0.13, 2)
    expect(evaluate(hits, 100, o, '4', 0.02).ok).toBe(3)
  })

  it('꼭 맞아야 하는 히트를 먼저 맞춘다', () => {
    const hits: HitInput[] = [
      { t: 1.0, must: false },
      { t: 2.0, must: false },
      { t: 3.25, must: true },
    ]
    const o = bestOffset(hits, 60, '4', 0.02)
    expect(evaluate(hits, 60, o, '4', 0.02).mustOk).toBe(1)
  })

  it('결과는 격자 절반 안쪽', () => {
    const hits = hitsAt(90, [2, 5]).map((h) => ({ ...h, t: h.t + 0.6 }))
    const p = gridSeconds(90, '4')
    const o = bestOffset(hits, 90, '4', 0.01)
    expect(Math.abs(o)).toBeLessThanOrEqual(p / 2 + 1e-9)
  })
})

describe('템포 탐색', () => {
  it('정수 템포로 만든 히트에서 그 템포를 1위로 찾는다', () => {
    const hits = hitsAt(128, [8, 22.5, 41, 63.5, 90])
    const r = searchTempos({ hits, bpmMin: 60, bpmMax: 200, integerOnly: false, grid: '8', tol: 1 / 24, searchOffset: false })
    expect(r.length).toBeGreaterThan(0)
    expect(r[0].bpm).toBe(128)
    expect(r[0].ok).toBe(5)
  })

  it('소수 템포도 찾는다', () => {
    const hits = hitsAt(97.35, [16, 40, 77, 130])
    const r = searchTempos({ hits, bpmMin: 80, bpmMax: 120, integerOnly: false, grid: '4', tol: 0.01, searchOffset: false })
    expect(r[0].ok).toBe(4)
    expect(Math.abs(r[0].bpm - 97.35)).toBeLessThan(0.05)
  })

  it('정수만', () => {
    const hits = hitsAt(97.35, [16, 40])
    const r = searchTempos({ hits, bpmMin: 80, bpmMax: 120, integerOnly: true, grid: '4', tol: 1 / 24, searchOffset: false })
    expect(r.every((e) => Number.isInteger(e.bpm))).toBe(true)
  })

  it('시작점 이동을 켜면 늦게 시작한 음악도 찾는다', () => {
    const hits = hitsAt(110, [6, 19, 33]).map((h) => ({ ...h, t: h.t + 0.21 }))
    const base = { hits, bpmMin: 100, bpmMax: 120, integerOnly: true, grid: '4' as const, tol: 0.02 }
    const on = searchTempos({ ...base, searchOffset: true })
    expect(on.find((e) => e.bpm === 110)?.ok).toBe(3)
  })

  it('비슷한 BPM은 하나로 묶고 최대 10개', () => {
    const hits = hitsAt(120, [4, 8])
    const r = searchTempos({ hits, bpmMin: 60, bpmMax: 200, integerOnly: false, grid: '16', tol: 0.04, searchOffset: false })
    expect(r.length).toBeLessThanOrEqual(10)
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) expect(Math.abs(r[i].bpm - r[j].bpm)).toBeGreaterThanOrEqual(0.1)
  })

  it('히트가 없으면 빈 결과', () => {
    expect(searchTempos({ hits: [], bpmMin: 60, bpmMax: 200, integerOnly: false, grid: '8', tol: 0.04, searchOffset: false })).toEqual([])
  })

  it('늦은 히트가 있으면 탐색 간격이 촘촘해진다', () => {
    expect(scanStep({ hits: [{ t: 10, must: false }], bpmMin: 60, tol: 0.04, integerOnly: false })).toBe(0.01)
    expect(scanStep({ hits: [{ t: 600, must: false }], bpmMin: 60, tol: 0.02, integerOnly: false })).toBe(0.001)
    expect(scanStep({ hits: [], bpmMin: 60, tol: 0.02, integerOnly: true })).toBe(1)
  })

  it('둥근 정도', () => {
    expect(roundness(120)).toBe(4)
    expect(roundness(120.5)).toBe(3)
    expect(roundness(120.3)).toBe(2)
    expect(roundness(120.25)).toBe(1)
    expect(roundness(120.125)).toBe(0)
  })
})

describe('마디 위치', () => {
  it('4/4, 120 BPM', () => {
    const m = { num: 4, den: 4 }
    expect(formatBarPos(barPosition(0, 120, 0, m))).toBe('1.1.0')
    expect(formatBarPos(barPosition(2, 120, 0, m))).toBe('2.1.0')
    expect(formatBarPos(barPosition(2.75, 120, 0, m))).toBe('2.2.480')
  })

  it('6/8은 8분음표가 한 박', () => {
    const m = { num: 6, den: 8 }
    // 120 BPM(4분음표) → 8분음표 0.25초, 한 마디 1.5초
    expect(formatBarPos(barPosition(1.75, 120, 0, m))).toBe('2.2.0')
  })

  it('시작점 이동과 시작 전', () => {
    const m = { num: 4, den: 4 }
    expect(formatBarPos(barPosition(0.5, 120, 0.5, m))).toBe('1.1.0')
    expect(barPosition(0, 120, 0.5, m).bar).toBe(0)
  })
})

describe('설정', () => {
  it('잘못된 값은 기본값', () => {
    const d = defaultSettings()
    const s = sanitizeSettings({ fps: 'x', grid: 3, bpmMin: 5, tolValue: -1, meter: { num: 99, den: 3 }, bpm: 'a' })
    expect(s.fps).toBe(d.fps)
    expect(s.grid).toBe(d.grid)
    expect(s.bpmMin).toBe(d.bpmMin)
    expect(s.tolValue).toBe(1)
    expect(s.meter).toEqual({ num: 4, den: 4 })
    expect(s.bpm).toBeNull()
    expect(sanitizeSettings({ bpm: 128.5 }).bpm).toBe(128.5)
  })

  it('붙여넣기', () => {
    const rows = parsePaste('01:00:05:12 문 닫힘\n\n*01:00:09:00\t폭발\n12.5, 컷')
    expect(rows.map((r) => [r.text, r.note, r.must])).toEqual([
      ['01:00:05:12', '문 닫힘', false],
      ['01:00:09:00', '폭발', true],
      ['12.5', '컷', false],
    ])
  })

  it('표 내보내기', () => {
    expect(toDelimited(['a', 'b'], [['1', 'x,y']], ',')).toBe('a,b\r\n1,"x,y"')
    expect(toDelimited(['a'], [['1\t2']], '\t')).toBe('a\n1 2')
  })
})
