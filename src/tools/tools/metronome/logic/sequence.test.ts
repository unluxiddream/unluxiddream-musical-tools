import { describe, expect, it } from 'vitest'
import { LookaheadScheduler } from '../../../../audio/scheduler/LookaheadScheduler'
import type { BarProvider, ScheduleEvent } from '../../../../audio/scheduler/types'
import {
  addBlock,
  BLOCK_MAX,
  blockAccents,
  defaultSequence,
  duplicateBlock,
  locate,
  makeBlock,
  moveBlock,
  parseSequence,
  removeBlock,
  sanitizeSequence,
  sequenceBarAt,
  serializeSequence,
  setSequenceReference,
  stripIds,
  subSkipped,
  updateBlock,
  type SequenceSettings,
} from './sequence'

const seqOf = (text: string, patch: Partial<SequenceSettings> = {}): SequenceSettings => {
  const r = parseSequence(text, 'quarter')
  if (!r.ok) throw new Error(JSON.stringify(r.error))
  return { ...defaultSequence(), ...patch, blocks: r.blocks }
}
const shape = (s: SequenceSettings) => stripIds(s).blocks

describe('텍스트 빠른 입력', () => {
  it('명세 예시', () => {
    expect(shape(seqOf('4/4*2, 7/8(2+2+3), 5/4(3+2)'))).toEqual([
      { meter: { num: 4, den: 4 }, bars: 2, groups: null, quarterBpm: null },
      { meter: { num: 7, den: 8 }, bars: 1, groups: [2, 2, 3], quarterBpm: null },
      { meter: { num: 5, den: 4 }, bars: 1, groups: [3, 2], quarterBpm: null },
    ])
  })

  it('블록 템포는 @, 화면 기준 음표 단위', () => {
    const r = parseSequence('6/8@60', 'quarter.')
    expect(r.ok && r.blocks[0].quarterBpm).toBe(90)
  })

  it('띄어쓰기, x 표기, 괄호 안 쉼표, 전각 쉼표', () => {
    expect(shape(seqOf(' 3 / 4 x 3 ，7/8 (2,2,3) * 2 '))).toEqual([
      { meter: { num: 3, den: 4 }, bars: 3, groups: null, quarterBpm: null },
      { meter: { num: 7, den: 8 }, bars: 2, groups: [2, 2, 3], quarterBpm: null },
    ])
  })

  it('오류: 몇 번째 항목이 왜 틀렸는지', () => {
    expect(parseSequence('', 'quarter')).toEqual({ ok: false, error: { kind: 'empty' } })
    expect(parseSequence('4/4, abc', 'quarter')).toEqual({ ok: false, error: { kind: 'format', item: 2, text: 'abc' } })
    expect(parseSequence('4/3', 'quarter')).toEqual({ ok: false, error: { kind: 'meter', item: 1, text: '4/3' } })
    expect(parseSequence('17/8', 'quarter')).toMatchObject({ ok: false, error: { kind: 'meter' } })
    expect(parseSequence('7/8(3+3)', 'quarter')).toEqual({
      ok: false,
      error: { kind: 'groups', item: 1, text: '7/8(3+3)', sum: 6, beats: 7 },
    })
    expect(parseSequence('4/4*0', 'quarter')).toMatchObject({ ok: false, error: { kind: 'bars', item: 1 } })
    expect(parseSequence('4/4*100', 'quarter')).toMatchObject({ ok: false, error: { kind: 'bars' } })
    expect(parseSequence('4/4@500', 'quarter')).toMatchObject({ ok: false, error: { kind: 'tempo' } })
    expect(parseSequence(Array(BLOCK_MAX + 1).fill('4/4').join(','), 'quarter')).toEqual({
      ok: false,
      error: { kind: 'tooMany', max: BLOCK_MAX },
    })
  })

  it('블록 → 텍스트 → 블록이 같다', () => {
    const text = '4/4*2, 7/8(2+2+3), 5/4(3+2)@90, 6/8*4'
    const s = seqOf(text)
    expect(serializeSequence(s.blocks, 'quarter')).toBe(text)
    expect(shape(seqOf(serializeSequence(s.blocks, 'quarter')))).toEqual(shape(s))
  })

  it('블록 템포 표기는 기준 음표를 따른다', () => {
    const s = seqOf('4/4@90')
    expect(serializeSequence(s.blocks, 'eighth')).toBe('4/4@180')
  })
})

describe('마디 번호 → 블록', () => {
  const blocks = seqOf('4/4*2, 7/8, 5/4').blocks
  it('누적 마디 수로 찾는다', () => {
    expect([0, 1, 2, 3].map((i) => locate(blocks, i, false))).toEqual([
      { block: 0, bar: 0 },
      { block: 0, bar: 1 },
      { block: 1, bar: 0 },
      { block: 2, bar: 0 },
    ])
  })
  it('반복이 꺼져 있으면 끝 뒤는 null', () => {
    expect(locate(blocks, 4, false)).toBeNull()
  })
  it('반복이 켜져 있으면 처음으로', () => {
    expect(locate(blocks, 4, true)).toEqual({ block: 0, bar: 0 })
    expect(locate(blocks, 6, true)).toEqual({ block: 1, bar: 0 })
  })
})

describe('템포 규칙과 마디', () => {
  it('음표 길이 유지: 4분음표 120이면 4/4 마디 2초, 7/8 마디 1.75초 (8분음표 0.25초)', () => {
    const s = seqOf('4/4, 7/8', { quarterBpm: 120 })
    const a = sequenceBarAt(s, 0, false)!
    const b = sequenceBarAt(s, 1, false)!
    expect(a.duration).toBe(2)
    expect(b.duration).toBe(1.75)
    expect(b.cuts[1]).toBe(0.25)
  })

  it('블록 템포를 지정한 블록만 템포가 바뀐다', () => {
    const s = seqOf('4/4, 4/4@60, 4/4', { quarterBpm: 120 })
    expect([0, 1, 2].map((i) => sequenceBarAt(s, i, false)!.duration)).toEqual([2, 4, 2])
  })

  it('마디 정보에 블록 번호, 블록 안 마디 번호', () => {
    const s = seqOf('4/4*2, 7/8')
    expect(sequenceBarAt(s, 1, false)!.meta).toEqual({ countIn: false, block: 0, bar: 1, bars: 2 })
    expect(sequenceBarAt(s, 2, false)!.meta).toEqual({ countIn: false, block: 1, bar: 0, bars: 1 })
  })

  it('카운트인: 첫 블록의 박자로 1마디, 그 뒤로 한 칸씩 밀린다', () => {
    const s = seqOf('7/8(2+2+3), 4/4')
    const c = sequenceBarAt(s, 0, true)!
    expect(c.meta?.countIn).toBe(true)
    expect(c.beats).toBe(7)
    expect(sequenceBarAt(s, 1, true)!.meta).toMatchObject({ countIn: false, block: 0 })
    expect(sequenceBarAt(s, 2, true)!.meta).toMatchObject({ block: 1 })
  })

  it('그룹이 없는 블록은 박자별 기본 강세, 있으면 그룹대로', () => {
    const [plain, grouped] = seqOf('7/8, 7/8(3+2+2)').blocks
    expect(blockAccents(plain, 'unit')).toEqual(['strong', 'weak', 'medium', 'weak', 'medium', 'weak', 'weak']) // 첫 프리셋 2+2+3
    expect(blockAccents(grouped, 'unit')).toEqual(['strong', 'weak', 'weak', 'medium', 'weak', 'medium', 'weak'])
  })

  it('복합박자 클릭 단위: 큰 박이면 그룹을 쓰지 않는다', () => {
    const [b] = seqOf('6/8(3+3)').blocks
    expect(blockAccents(b, 'unit').length).toBe(6)
    expect(blockAccents(b, 'big')).toEqual(['strong', 'medium'])
  })

  it('쓸 수 없는 세분은 그 블록에서만 빠진다', () => {
    // 4분음표 280: 4/4 박 0.214초 → 4분할 53.6ms(불가), 2/2 박 0.429초 → 4분할 107ms(가능)
    const s = seqOf('4/4, 2/2', { quarterBpm: 280, sub: 4 })
    expect(subSkipped(s, s.blocks[0])).toBe(true)
    expect(subSkipped(s, s.blocks[1])).toBe(false)
    expect(sequenceBarAt(s, 0, false)!.clicks.length).toBe(4)
    expect(sequenceBarAt(s, 1, false)!.clicks.length).toBe(8)
  })
})

describe('편집', () => {
  const base = seqOf('4/4, 7/8, 5/4').blocks
  it('추가, 최대 개수', () => {
    expect(addBlock(base).length).toBe(4)
    const full = Array.from({ length: BLOCK_MAX }, () => makeBlock({ num: 4, den: 4 }))
    expect(addBlock(full).length).toBe(BLOCK_MAX)
  })
  it('복제는 바로 뒤에, 새 식별자로', () => {
    const d = duplicateBlock(base, base[1].id)
    expect(d.map((b) => `${b.meter.num}/${b.meter.den}`)).toEqual(['4/4', '7/8', '7/8', '5/4'])
    expect(d[2].id).not.toBe(d[1].id)
  })
  it('삭제, 최소 1개는 남긴다', () => {
    expect(removeBlock(base, base[0].id).length).toBe(2)
    expect(removeBlock([base[0]], base[0].id).length).toBe(1)
  })
  it('순서 변경', () => {
    expect(moveBlock(base, 0, 2).map((b) => b.meter.num)).toEqual([7, 5, 4])
    expect(moveBlock(base, 2, 0).map((b) => b.meter.num)).toEqual([5, 4, 7])
    expect(moveBlock(base, 1, 99).map((b) => b.meter.num)).toEqual([4, 5, 7])
  })
  it('박자를 바꿔 그룹 합이 맞지 않으면 그룹을 지운다, 마디 수는 1~99', () => {
    const [g] = seqOf('7/8(2+2+3)').blocks
    expect(updateBlock([g], g.id, { meter: { num: 5, den: 8 } })[0].groups).toBeNull()
    expect(updateBlock([g], g.id, { bars: 150 })[0].bars).toBe(99)
    expect(updateBlock([g], g.id, { bars: 0 })[0].bars).toBe(1)
  })
  it('기준 음표 변경은 실제 속도 유지', () => {
    const r = setSequenceReference({ ...defaultSequence(), quarterBpm: 60 }, 'quarter.')
    expect(r.settings.quarterBpm).toBe(60)
    expect(r.clamped).toBeNull()
  })
})

describe('저장값 검증', () => {
  it('깨진 값은 기본값으로, 깨진 블록은 뺀다', () => {
    expect(shape(sanitizeSequence(null))).toEqual(shape(defaultSequence()))
    const s = sanitizeSequence({ blocks: [{ meter: { num: 4, den: 3 } }, { meter: { num: 3, den: 4 }, bars: 500, groups: [1, 1] }] })
    expect(stripIds(s).blocks).toEqual([{ meter: { num: 3, den: 4 }, bars: 1, groups: null, quarterBpm: null }])
  })
  it('정상 값은 그대로 (식별자 제외)', () => {
    const s = seqOf('4/4*2, 7/8(2+2+3)@90', { repeat: false, unit: 'big', sub: 3, sound: 'clave', countIn: true })
    expect(stripIds(sanitizeSequence(JSON.parse(JSON.stringify(s))))).toEqual(stripIds(s))
  })
})

describe('스케줄러와 함께 (엔진은 그대로, 공급자만 새로)', () => {
  function run(getS: () => SequenceSettings, steps: (h: { advance(sec: number): void; replan(): void }) => void) {
    let now = 0
    let timer: (() => void) | null = null
    const played: { time: number; cancelled: boolean }[] = []
    const provider: BarProvider = { barAt: (i) => sequenceBarAt(getS(), i, false) }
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
        isHidden: () => false,
      },
      { startDelay: 0.1 },
    )
    const events: ScheduleEvent[] = []
    s.start()
    steps({
      advance: (sec) => {
        const end = now + sec
        while (now + 0.025 <= end + 1e-9) {
          now += 0.025
          timer?.()
          events.push(...s.takeDue(now))
        }
        now = end
      },
      replan: () => s.replan(),
    })
    return { audible: played.filter((p) => !p.cancelled).map((p) => +p.time.toFixed(4)), events }
  }

  it('블록 경계가 정확하고, 반복이 꺼져 있으면 끝 이벤트로 멈춘다', () => {
    // 4분음표 120: 2/4 (1초) → 3/8 (0.75초, 8분음표 0.25초)
    const s = seqOf('2/4, 3/8', { quarterBpm: 120, repeat: false })
    const r = run(() => s, (h) => h.advance(3))
    expect(r.audible).toEqual([0.1, 0.6, 1.1, 1.35, 1.6])
    const end = r.events.find((e) => e.kind === 'end')
    expect(end && +end.time.toFixed(4)).toBe(1.85)
  })

  it('반복이 켜져 있으면 처음 블록으로 돌아간다', () => {
    const s = seqOf('2/4, 3/8', { quarterBpm: 120, repeat: true })
    const r = run(() => s, (h) => h.advance(3))
    // 2/4: 0.1, 0.6 / 3/8: 1.1, 1.35, 1.6 / 다시 2/4: 1.85, 2.35 / 3/8: 2.85
    expect(r.audible.slice(5, 8)).toEqual([1.85, 2.35, 2.85])
  })

  it('재생 중 블록 순서를 바꾸면 다음 박부터 새 시퀀스', () => {
    let s = seqOf('4/4, 3/4', { quarterBpm: 120 })
    const r = run(
      () => s,
      (h) => {
        h.advance(0.3) // 4/4 첫 박 0.1 울림, 다음 박 0.6
        s = { ...s, blocks: moveBlock(s.blocks, 1, 0) } // 3/4가 앞으로
        h.replan()
        h.advance(2)
      },
    )
    // 0번 마디가 이제 3/4: 박 1(0.6), 박 2(1.1)까지, 다음 마디(4/4)는 1.6부터
    expect(r.audible.slice(0, 5)).toEqual([0.1, 0.6, 1.1, 1.6, 2.1])
    const cut = r.events.find((e) => e.kind === 'cut' && Math.abs(e.time - 1.6) < 1e-6)
    expect(cut?.kind === 'cut' && cut.bar.meta?.block).toBe(1)
  })
})
