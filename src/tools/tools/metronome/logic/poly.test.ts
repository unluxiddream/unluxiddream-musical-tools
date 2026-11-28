import { describe, expect, it } from 'vitest'
import { LookaheadScheduler } from '../../../../audio/scheduler/LookaheadScheduler'
import type { BarProvider } from '../../../../audio/scheduler/types'
import {
  buildPolyBar,
  countOptionAllowed,
  DEFAULT_POLY,
  layerAudible,
  maxPolyTempo,
  polyClickDb,
  polyLevel,
  ratioAllowed,
  sanitizePoly,
  setPolyMeter,
  setPolyReference,
  setPolySpan,
  setPolyTempo,
  setRatio,
  spanSeconds,
  swapRatio,
  updateLayer,
  type PolySettings,
} from './poly'
import { displayTempo } from './tempo'

const d = DEFAULT_POLY
const ratio = (a: number, b: number, patch: Partial<PolySettings> = {}): PolySettings => {
  const s = { ...d, ...patch }
  return { ...s, layers: [{ ...s.layers[0], count: a }, { ...s.layers[1], count: b }] }
}
const layerTimes = (s: PolySettings, layer: number) =>
  buildPolyBar(s)
    .clicks.filter((c) => c.layer === layer)
    .map((c) => +c.at.toFixed(6))

describe('구간 길이', () => {
  it('1박 = 기준 음표 하나', () => {
    expect(spanSeconds({ ...d, quarterBpm: 60, ref: 'quarter' })).toBe(1)
    // 6/8에서 온 점4분음표 = 40 (4분음표 60): 1박 1.5초
    expect(spanSeconds({ ...d, quarterBpm: 60, ref: 'quarter.' })).toBe(1.5)
  })
  it('1마디 = 박자의 마디 길이', () => {
    expect(spanSeconds({ ...d, quarterBpm: 60, span: 'bar', meter: { num: 4, den: 4 } })).toBe(4)
    expect(spanSeconds({ ...d, quarterBpm: 60, span: 'bar', meter: { num: 7, den: 8 } })).toBe(3.5)
  })
})

describe('폴리리듬 마디', () => {
  it('3:2, 4분음표 60, 1박: A는 1/3초, B는 1/2초 간격', () => {
    const s = ratio(3, 2, { quarterBpm: 60 })
    expect(layerTimes(s, 0)).toEqual([0, 0.333333, 0.666667])
    expect(layerTimes(s, 1)).toEqual([0, 0.5])
    const bar = buildPolyBar(s)
    expect(bar.duration).toBe(1)
    expect(bar.beats).toBe(3)
    expect(bar.cuts.map((c) => +c.toFixed(6))).toEqual([0, 0.333333, 0.666667])
  })

  it('레이어의 소리와 팬이 클릭에 들어간다', () => {
    const bar = buildPolyBar(ratio(3, 2))
    const b = bar.clicks.find((c) => c.layer === 1)!
    expect(b.sound).toBe('rimshot')
    expect(b.pan).toBe(0.3)
    expect(bar.clicks.find((c) => c.layer === 0)!.pan).toBe(-0.3)
  })

  it('만나는 첫 박은 두 레이어 모두 강, 나머지는 약', () => {
    const bar = buildPolyBar(ratio(3, 2))
    expect(bar.clicks.filter((c) => c.at === 0).map((c) => c.level)).toEqual(['strong', 'strong'])
    expect(bar.clicks.filter((c) => c.at > 0).every((c) => c.level === 'weak')).toBe(true)
  })

  it('서로소가 아니면 중간에 다시 만나는 박은 중 (4:6의 가운데)', () => {
    const s = ratio(4, 6)
    expect([0, 1, 2, 3].map((k) => polyLevel(s, 0, k))).toEqual(['strong', 'weak', 'medium', 'weak'])
    expect([0, 1, 2, 3, 4, 5].map((k) => polyLevel(s, 1, k))).toEqual(['strong', 'weak', 'weak', 'medium', 'weak', 'weak'])
  })

  it('예비박은 레이어 A만', () => {
    const bar = buildPolyBar(ratio(3, 2), true)
    expect(bar.clicks.every((c) => c.layer === 0)).toBe(true)
    expect(bar.clicks.length).toBe(3)
    expect(bar.meta?.countIn).toBe(true)
  })
})

describe('비율 제한과 60ms 조건', () => {
  it('같은 수는 고를 수 없다', () => {
    expect(ratioAllowed(d, 3, 3)).toBe(false)
    expect(countOptionAllowed(ratio(3, 2), 0, 2)).toBe(false)
    expect(setRatio(d, 4, 4)).toBe(d)
  })

  it('서로소가 아닌 비율은 허용', () => {
    expect(ratioAllowed(d, 4, 6)).toBe(true)
  })

  it('레이어 안 간격이 60ms보다 짧아지는 비율은 고를 수 없다', () => {
    // 4분음표 120, 1박 = 0.5초: 8분할 62.5ms(가능), 9분할 55.6ms(불가)
    const s = ratio(3, 2, { quarterBpm: 120 })
    expect(countOptionAllowed(s, 0, 8)).toBe(true)
    expect(countOptionAllowed(s, 0, 9)).toBe(false)
  })

  it('템포 최댓값', () => {
    // 3:2, 1박: 60 / (0.06 × 3) = 333.3 → 300
    expect(maxPolyTempo(ratio(3, 2))).toBe(300)
    // 9:2, 1박: 60 / (0.06 × 9) = 111.1
    expect(maxPolyTempo(ratio(9, 2))).toBe(111.1)
  })

  it('템포를 올려 조건에 걸리면 가능한 최댓값으로 맞추고 안내', () => {
    const r = setPolyTempo(ratio(9, 2, { quarterBpm: 100 }), 150)
    expect(displayTempo(r.settings.quarterBpm, r.settings.ref)).toBe(111.1)
    expect(r.notices).toEqual([{ kind: 'polyMax', value: 111.1 }])
  })

  it('범위 밖 템포는 경계값 + 안내', () => {
    expect(setPolyTempo(d, 5).notices).toEqual([{ kind: 'clamped', value: 20 }])
  })

  it('구간을 바꿔 조건에 걸려도 템포를 맞춘다', () => {
    // 9:2, 1마디(4/4) 4분음표 110 → 1박으로 바꾸면 111.1 이하라 그대로
    const a = setPolySpan(ratio(9, 2, { span: 'bar', quarterBpm: 110 }), 'beat')
    expect(a.notices).toEqual([])
    // 기준 음표를 8분음표로 바꾸면 1박이 짧아져 조건에 걸린다: 8분음표 220 → 111.1
    const b = setPolyReference(ratio(9, 2, { quarterBpm: 110 }), 'eighth')
    expect(displayTempo(b.settings.quarterBpm, b.settings.ref)).toBe(111.1)
    expect(b.notices.some((n) => n.kind === 'polyMax')).toBe(true)
  })
})

describe('상태 전환', () => {
  it('A, B 맞바꾸기는 수만 바꾼다', () => {
    const s = swapRatio(ratio(3, 2))
    expect(s.layers.map((l) => l.count)).toEqual([2, 3])
    expect(s.layers[0].sound).toBe(d.layers[0].sound)
  })

  it('박자를 바꾸면 기준 음표가 박자에 맞게 (실제 속도 유지)', () => {
    const r = setPolyMeter({ ...d, quarterBpm: 60, span: 'bar' }, { num: 6, den: 8 })
    expect(r.settings.ref).toBe('quarter.')
    expect(displayTempo(r.settings.quarterBpm, r.settings.ref)).toBe(40)
  })

  it('레이어 설정 변경은 수를 바꾸지 않는다', () => {
    const s = updateLayer(d, 1, { pan: -100, count: 9 } as never)
    expect(s.layers[1].pan).toBe(-100)
    expect(s.layers[1].count).toBe(2)
  })
})

describe('볼륨, 솔로, 뮤트', () => {
  const L = d.layers
  it('뮤트된 레이어는 들리지 않는다', () => {
    expect(layerAudible([{ ...L[0], mute: true }, L[1]], 0)).toBe(false)
    expect(layerAudible([{ ...L[0], mute: true }, L[1]], 1)).toBe(true)
  })
  it('솔로가 켜져 있으면 솔로인 레이어만', () => {
    const ls = [{ ...L[0], solo: true }, L[1]]
    expect(layerAudible(ls, 0)).toBe(true)
    expect(layerAudible(ls, 1)).toBe(false)
  })
  it('솔로와 뮤트가 같이 켜지면 뮤트가 우선', () => {
    expect(layerAudible([{ ...L[0], solo: true, mute: true }, L[1]], 0)).toBe(false)
  })
  it('클릭 이득: 레벨 볼륨 + 레이어 볼륨, 중은 강과 약의 가운데', () => {
    const v = { ...d.volume, strong: 0, weak: -8 }
    expect(polyClickDb(v, 'strong', { ...L[0], volumeDb: -3 })).toBe(-3)
    expect(polyClickDb(v, 'medium', L[0])).toBe(-4)
    expect(polyClickDb(v, 'weak', L[0])).toBe(-8)
  })
})

describe('저장값 검증', () => {
  it('깨진 값은 기본값으로', () => {
    expect(sanitizePoly(null)).toEqual(d)
    const s = sanitizePoly({ layers: [{ count: 12, pan: 500, sound: 'x' }, { count: 1.5 }], span: 'x' })
    expect(s.layers[0].count).toBe(3)
    expect(s.layers[0].pan).toBe(-30)
    expect(s.layers[0].sound).toBe('woodblock')
    expect(s.span).toBe('beat')
  })
  it('같은 수는 기본 비율로', () => {
    const s = sanitizePoly({ ...d, layers: [{ ...d.layers[0], count: 5 }, { ...d.layers[1], count: 5 }] })
    expect(s.layers.map((l) => l.count)).toEqual([3, 2])
  })
  it('정상 값은 그대로', () => {
    const s: PolySettings = { ...ratio(5, 4), span: 'bar', meter: { num: 7, den: 8 }, flash: 'all', countIn: true }
    expect(sanitizePoly(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
})

describe('스케줄러와 함께 (엔진은 그대로, 공급자만 새로)', () => {
  function run(provider: BarProvider, steps: (h: { replan(): void; advance(sec: number): void }) => void) {
    let now = 0
    let timer: (() => void) | null = null
    const played: { time: number; layer: number; cancelled: boolean }[] = []
    const s = new LookaheadScheduler(
      provider,
      {
        now: () => now,
        play: (c, time) => {
          const rec = { time, layer: c.layer, cancelled: false }
          played.push(rec)
          return { cancel: () => void (rec.cancelled = true) }
        },
        setTimer: (fn) => {
          timer = fn
          return 1
        },
        clearTimer: () => void (timer = null),
        isHidden: () => false,
      },
      { startDelay: 0.1 },
    )
    s.start()
    steps({
      replan: () => s.replan(),
      advance: (sec) => {
        const end = now + sec
        while (now + 0.025 <= end + 1e-9) {
          now += 0.025
          timer?.()
        }
        now = end
      },
    })
    const audible = (layer: number) => played.filter((p) => !p.cancelled && p.layer === layer).map((p) => +p.time.toFixed(4))
    return { audible }
  }

  it('두 레이어를 같은 오디오 시계로 예약한다', () => {
    const s = ratio(3, 2, { quarterBpm: 60 })
    const r = run({ barAt: () => buildPolyBar(s) }, (h) => h.advance(2))
    expect(r.audible(0).slice(0, 6)).toEqual([0.1, 0.4333, 0.7667, 1.1, 1.4333, 1.7667])
    expect(r.audible(1).slice(0, 4)).toEqual([0.1, 0.6, 1.1, 1.6])
  })

  it('재생 중 템포를 바꾸면 레이어 A의 다음 박부터 두 레이어 모두 새 템포', () => {
    let s = ratio(2, 3, { quarterBpm: 60 })
    const r = run({ barAt: () => buildPolyBar(s) }, (h) => {
      h.advance(0.3) // A: 0.1 울림, 다음 A 박 0.6
      s = { ...s, quarterBpm: 120 } // 구간 0.5초
      h.replan()
      h.advance(1.5)
    })
    // A의 2번째 박(0.6)부터 새 구간: 구간 시작 = 0.6 - 0.25 = 0.35 → A 0.6, 0.85, 1.1 ...
    expect(r.audible(0).slice(0, 4)).toEqual([0.1, 0.6, 0.85, 1.1])
    // B는 0.1, 0.4333(기존, 기준점 전), 그 뒤 새 구간 기준 0.35 + 0.3333 = 0.6833, 0.85, ...
    expect(r.audible(1).slice(0, 4)).toEqual([0.1, 0.4333, 0.6833, 0.85])
  })
})
