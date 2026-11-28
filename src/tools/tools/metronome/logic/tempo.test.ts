import { describe, expect, it } from 'vitest'
import { scaleTempo, tap, TAP_RESET_MS, type TapState } from './tap'
import {
  changeReference,
  clampTempo,
  displayTempo,
  formatTempo,
  parseTempoInput,
  setDisplayTempo,
  tempoTerm,
} from './tempo'

describe('템포 범위', () => {
  it('20~300, 소수 첫째 자리로 맞춘다', () => {
    expect(clampTempo(120.54)).toEqual({ value: 120.5, clamped: false })
    expect(clampTempo(19.9)).toEqual({ value: 20, clamped: true })
    expect(clampTempo(300.04)).toEqual({ value: 300, clamped: false })
    expect(clampTempo(300.06)).toEqual({ value: 300, clamped: true })
    expect(clampTempo(20)).toEqual({ value: 20, clamped: false })
    expect(clampTempo(NaN).clamped).toBe(true)
  })

  it('입력 문자열 해석', () => {
    expect(parseTempoInput(' 120.5 ')).toBe(120.5)
    expect(parseTempoInput('120,5')).toBe(120.5)
    expect(parseTempoInput('500')).toBe(500)
    expect(parseTempoInput('abc')).toBeNull()
    expect(parseTempoInput('-5')).toBeNull()
    expect(parseTempoInput('')).toBeNull()
  })

  it('표기', () => {
    expect(formatTempo(120)).toBe('120')
    expect(formatTempo(120.5)).toBe('120.5')
  })
})

describe('기준 음표 환산', () => {
  it('4분음표 60 → 점4분음표 40, 8분음표 120 (실제 속도 유지)', () => {
    expect(changeReference(60, 'quarter.')).toEqual({ quarterBpm: 60, display: 40, clamped: false })
    expect(changeReference(60, 'eighth')).toEqual({ quarterBpm: 60, display: 120, clamped: false })
    expect(changeReference(120, 'half')).toEqual({ quarterBpm: 120, display: 60, clamped: false })
    expect(displayTempo(120, 'eighth')).toBe(240)
  })

  it('환산 결과가 범위를 벗어나면 경계값으로 맞추고 실제 속도도 바뀐다', () => {
    // 4분음표 200 → 8분음표 400은 범위 밖 → 8분음표 300 = 4분음표 150
    expect(changeReference(200, 'eighth')).toEqual({ quarterBpm: 150, display: 300, clamped: true })
    // 4분음표 30 → 2분음표 15 → 20 (= 4분음표 40)
    expect(changeReference(30, 'half')).toEqual({ quarterBpm: 40, display: 20, clamped: true })
  })

  it('화면 숫자를 정하면 기준 음표에 맞게 4분음표 BPM이 정해진다', () => {
    expect(setDisplayTempo(40, 'quarter.')).toEqual({ quarterBpm: 60, display: 40, clamped: false })
    expect(setDisplayTempo(350, 'quarter')).toEqual({ quarterBpm: 300, display: 300, clamped: true })
  })

  it('나누어떨어지지 않는 값은 화면에서만 반올림한다', () => {
    const r = changeReference(121, 'quarter.')
    expect(r.quarterBpm).toBe(121)
    expect(r.display).toBe(80.7)
  })
})

describe('템포 용어', () => {
  it('각 용어는 그리드 첫 값부터', () => {
    expect(tempoTerm(40)).toBe('Largo')
    expect(tempoTerm(59.9)).toBe('Largo')
    expect(tempoTerm(60)).toBe('Larghetto')
    expect(tempoTerm(120)).toBe('Moderato')
    expect(tempoTerm(125.9)).toBe('Moderato')
    expect(tempoTerm(126)).toBe('Allegro')
    expect(tempoTerm(219.9)).toBe('Presto')
  })

  it('40 미만과 220 이상은 표시하지 않는다', () => {
    expect(tempoTerm(39.9)).toBeNull()
    expect(tempoTerm(220)).toBeNull()
    expect(tempoTerm(300)).toBeNull()
  })
})

describe('탭 템포', () => {
  const run = (times: number[], start: TapState = []) => {
    let st = start
    let last = null as ReturnType<typeof tap>['tempo']
    for (const t of times) {
      const r = tap(st, t)
      st = r.state
      last = r.tempo
    }
    return { state: st, tempo: last }
  }

  it('탭이 하나면 계산하지 않는다', () => {
    expect(tap([], 1000).tempo).toBeNull()
  })

  it('간격 평균으로 계산하고 정수로 반올림한다 (소수점 없음)', () => {
    expect(run([0, 500, 1000, 1500]).tempo).toEqual({ value: 120, clamped: false })
    // 평균 간격 (0 → 1490) / 3 = 496.67ms → 120.8 → 121
    expect(run([0, 490, 1000, 1490]).tempo?.value).toBe(121)
    // 120.4 → 120
    expect(run([0, 498.3]).tempo?.value).toBe(120)
  })

  it('최근 8개 간격만 쓴다', () => {
    // 처음 몇 번은 느리게(1000ms), 그 뒤 8번은 500ms
    const times = [0, 1000, 2000]
    for (let i = 1; i <= 8; i++) times.push(2000 + i * 500)
    const r = run(times)
    expect(r.state.length).toBe(9)
    expect(r.tempo?.value).toBe(120)
  })

  it('마지막 탭 후 2초가 지나면 새로 시작한다', () => {
    const r = run([0, 500, 1000, 1000 + TAP_RESET_MS + 1])
    expect(r.state.length).toBe(1)
    expect(r.tempo).toBeNull()
    // 2초 정각은 이어서 계산
    expect(run([0, TAP_RESET_MS]).tempo?.value).toBe(30)
  })

  it('범위 밖은 경계값으로 맞춘다', () => {
    expect(run([0, 100]).tempo).toEqual({ value: 300, clamped: true })
    expect(run([0, 1999]).tempo).toEqual({ value: 30, clamped: false })
  })

  it('×2, ÷2', () => {
    expect(scaleTempo(90, 2)).toEqual({ value: 180, clamped: false })
    expect(scaleTempo(90.5, 0.5)).toEqual({ value: 45.3, clamped: false })
    expect(scaleTempo(200, 2)).toEqual({ value: 300, clamped: true })
    expect(scaleTempo(30, 0.5)).toEqual({ value: 20, clamped: true })
  })
})
