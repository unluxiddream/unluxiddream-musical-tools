import { describe, expect, it } from 'vitest'
import { LookaheadScheduler } from './LookaheadScheduler'
import type { BarInfo, BarProvider } from './types'

/** n박, 박 길이 sec인 마디 */
function bar(n: number, sec: number, meta?: Record<string, unknown>): BarInfo {
  const cuts = Array.from({ length: n }, (_, i) => i * sec)
  return {
    duration: n * sec,
    cuts,
    beats: n,
    clicks: cuts.map((at, i) => ({ at, level: i === 0 ? 'strong' : 'weak', layer: 0, sound: 'woodblock', pan: 0, beat: i })),
    meta,
  }
}

/** 가짜 오디오 시계와 타이머. step()으로 시간을 흘린다 */
function harness(provider: BarProvider, opts: { hidden?: boolean } = {}) {
  let now = 0
  let hidden = opts.hidden ?? false
  let timer: (() => void) | null = null
  let onVis: (() => void) | null = null
  const played: { time: number; cancelled: boolean }[] = []
  const s = new LookaheadScheduler(
    provider,
    {
      now: () => now,
      play: (_c, time) => {
        const rec = { time, cancelled: false }
        played.push(rec)
        return { cancel: () => void (rec.cancelled = true) }
      },
      setTimer: (fn) => {
        timer = fn
        return 1
      },
      clearTimer: () => void (timer = null),
      isHidden: () => hidden,
      onVisibilityChange: (fn) => {
        onVis = fn
        return () => void (onVis = null)
      },
    },
    { startDelay: 0.1 },
  )
  return {
    s,
    played,
    /** 25ms 단위로 시간을 흘리며 타이머를 부른다 (gap: 타이머가 늦게 불리는 간격) */
    advance(sec: number, gap = 0.025) {
      const end = now + sec
      while (now + gap <= end + 1e-9) {
        now += gap
        timer?.()
      }
      now = end
    },
    setHidden(v: boolean) {
      hidden = v
      onVis?.()
    },
    get now() {
      return now
    },
    /** 울릴(취소되지 않은) 클릭 시각 */
    audible: () => played.filter((p) => !p.cancelled).map((p) => +p.time.toFixed(6)),
  }
}

const steady = (b: BarInfo): BarProvider => ({ barAt: () => b })

describe('LookaheadScheduler', () => {
  it('오디오 시계 기준으로 정확한 간격에 예약한다 (타이머가 늦어도)', () => {
    const h = harness(steady(bar(4, 0.5)))
    h.s.start()
    h.advance(2.05, 0.04) // 타이머 간격이 40ms로 들쭉날쭉해도
    expect(h.audible()).toEqual([0.1, 0.6, 1.1, 1.6, 2.1])
  })

  it('보이는 동안에는 약 100ms 앞까지만 예약한다', () => {
    const h = harness(steady(bar(4, 0.05)))
    h.s.start()
    expect(Math.max(...h.audible())).toBeLessThanOrEqual(0.1 + 1e-9)
    h.advance(0.5)
    expect(Math.max(...h.audible())).toBeLessThanOrEqual(0.5 + 0.1 + 1e-9)
  })

  it('숨겨지면 예약 범위를 1.5초로 늘려서, 타이머가 1초에 한 번만 불려도 박이 끊기지 않는다', () => {
    const h = harness(steady(bar(4, 0.25)))
    h.s.start()
    h.setHidden(true)
    h.advance(5, 1)
    const t = h.audible()
    // 0.1부터 0.25 간격으로 빈틈 없이
    for (let i = 1; i < t.length; i++) expect(t[i] - t[i - 1]).toBeCloseTo(0.25)
    expect(t[t.length - 1]).toBeGreaterThanOrEqual(5)
  })

  it('재생 중 템포를 바꾸면 다음 박부터 적용된다 (튀거나 겹치지 않음)', () => {
    let b = bar(4, 0.5)
    const h = harness({ barAt: () => b })
    h.s.start()
    h.advance(0.7) // 0.1, 0.6 울림. 다음 박 1.1
    b = bar(4, 0.25)
    h.s.replan()
    h.advance(1.5)
    // 1.1은 원래 자리(박 2), 그 뒤부터 0.25 간격. 박 4(1.6 → 1.35) 다음 마디 시작 1.6
    expect(h.audible().slice(0, 7)).toEqual([0.1, 0.6, 1.1, 1.35, 1.6, 1.85, 2.1])
  })

  it('이미 미리 예약한 클릭도 기준점 뒤라면 취소하고 새로 예약한다 (숨김 상태)', () => {
    let b = bar(4, 0.5)
    const h = harness({ barAt: () => b }, { hidden: true })
    h.s.start()
    h.advance(0.3)
    expect(h.audible().length).toBeGreaterThan(3) // 1.5초 앞까지 예약됨
    b = bar(4, 0.25)
    h.s.replan()
    h.advance(2)
    const t = h.audible()
    expect(t.slice(0, 5)).toEqual([0.1, 0.6, 0.85, 1.1, 1.35])
    // 같은 시각에 두 번 울리는 클릭이 없다
    expect(new Set(t).size).toBe(t.length)
  })

  it('기준점 전에 울릴 클릭은 아직 예약 전이어도 기존 설정대로 울린다 (느린 템포의 세분)', () => {
    // 박 1초, 박마다 0.5초 지점에 세분 클릭
    const sub = (sec: number): BarInfo => {
      const b = bar(2, sec)
      b.clicks = b.cuts.flatMap((at, i) => [
        { at, level: i === 0 ? 'strong' : 'weak', layer: 0, sound: 'woodblock', pan: 0, beat: i },
        { at: at + sec / 2, level: 'sub', layer: 0, sound: 'woodblock', pan: 0, beat: i },
      ])
      return b
    }
    let b = sub(1)
    const h = harness({ barAt: () => b })
    h.s.start()
    h.advance(0.2) // 0.1 울림. 세분 0.6은 아직 예약 범위 밖, 다음 박 1.1
    b = sub(0.5)
    h.s.replan()
    h.advance(1.5)
    expect(h.audible().slice(0, 5)).toEqual([0.1, 0.6, 1.1, 1.35, 1.6])
  })

  it('박 수가 줄어 그 박이 없으면 기준점에서 새 마디를 시작한다', () => {
    let b = bar(4, 0.5)
    const h = harness({ barAt: () => b })
    h.s.start()
    h.advance(1.2) // 0.1, 0.6, 1.1 울림 (박 3까지). 다음은 박 4(인덱스 3) 1.6
    b = bar(3, 0.5) // 3/4로 변경 → 인덱스 3 박이 없다
    h.s.replan()
    h.advance(1)
    expect(h.audible()).toEqual([0.1, 0.6, 1.1, 1.6, 2.1])
  })

  it('화면 이벤트: 시각이 된 것만 꺼낸다, 마디 번호 포함', () => {
    const h = harness(steady(bar(2, 0.5)))
    h.s.start()
    h.advance(1.2)
    const due = h.s.takeDue(1.2)
    const cuts = due.filter((e) => e.kind === 'cut').map((e) => [e.barIndex, e.kind === 'cut' ? e.cut : -1])
    expect(cuts).toEqual([
      [0, 0],
      [0, 1],
      [1, 0],
    ])
    expect(h.s.takeDue(1.2)).toEqual([])
  })

  it('공급자가 null을 돌려주면 끝 이벤트를 내고 더 예약하지 않는다', () => {
    const h = harness({ barAt: (i) => (i < 2 ? bar(2, 0.25) : null) })
    h.s.start()
    h.advance(2)
    expect(h.audible()).toEqual([0.1, 0.35, 0.6, 0.85])
    expect(h.s.takeDue(2).some((e) => e.kind === 'end' && Math.abs(e.time - 1.1) < 1e-9)).toBe(true)
  })

  it('예비박 같은 마디별 정보를 그대로 전달한다', () => {
    const h = harness({ barAt: (i) => bar(2, 0.25, { countIn: i === 0 }) })
    h.s.start()
    h.advance(1)
    const metas = h.s.takeDue(1).filter((e) => e.kind === 'cut' && e.cut === 0)
    expect(metas.map((e) => (e.kind === 'cut' ? e.bar.meta?.countIn : null))).toEqual([true, false])
  })

  it('정지하면 아직 울리지 않은 예약을 모두 취소한다', () => {
    const h = harness(steady(bar(4, 0.5)), { hidden: true })
    h.s.start()
    h.advance(0.2)
    h.s.stop()
    expect(h.audible()).toEqual([0.1])
    expect(h.s.running).toBe(false)
  })

  it('타이머가 오래 멈췄다 돌아오면 지난 클릭은 몰아서 내지 않고 건너뛴다', () => {
    const h = harness(steady(bar(4, 0.25)))
    h.s.start()
    h.advance(0.05)
    h.advance(2, 2) // 2초 동안 타이머가 불리지 않음
    const t = h.audible()
    expect(t.filter((x) => x < 2 - 0.02 && x > 0.15)).toEqual([])
  })
})
