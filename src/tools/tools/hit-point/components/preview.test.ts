import { describe, expect, it } from 'vitest'
import { buildPreviewBar, splitBeat } from './usePreview'

const input = { bpm: 120, offset: 0.1, meter: { num: 4, den: 4 }, hits: [0.6, 1.4, 3] }

describe('buildPreviewBar', () => {
  it('builds a whole bar from beat 0', () => {
    const bar = buildPreviewBar(input, 0)!
    expect(bar.duration).toBeCloseTo(2)
    expect(bar.cuts).toEqual([0, 0.5, 1, 1.5])
    expect(bar.meta).toEqual({ bar: 0, start: 0.1 })
    expect(bar.clicks.filter((c) => c.layer === 1).map((c) => c.at)).toEqual([0.5, expect.closeTo(1.3)])
  })

  it('starts mid-bar from the given beat', () => {
    const bar = buildPreviewBar(input, 0, 2)!
    expect(bar.duration).toBeCloseTo(1)
    expect(bar.cuts).toEqual([0, 0.5])
    expect(bar.beats).toBe(2)
    expect(bar.meta?.start).toBeCloseTo(1.1)
    expect(bar.clicks.filter((c) => c.layer === 0).map((c) => c.level)).toEqual(['weak', 'weak'])
    // 0.6 히트는 시작 전이라 빠지고 1.4만 남는다
    expect(bar.clicks.filter((c) => c.layer === 1).map((c) => c.at)).toEqual([expect.closeTo(0.3)])
  })

  it('ends after the last hit plus one bar', () => {
    expect(buildPreviewBar(input, 2)).not.toBeNull()
    expect(buildPreviewBar(input, 3)).toBeNull()
  })
})

describe('splitBeat', () => {
  it('handles negative beats', () => {
    expect(splitBeat(6, 4)).toEqual({ bar: 1, beat: 2 })
    expect(splitBeat(-1, 4)).toEqual({ bar: -1, beat: 3 })
  })
})
