import { describe, expect, it } from 'vitest'
import { chordKey, HISTORY_MAX, pushHistory, type HistoryEntry } from '../../tools/tools/chord-finder/logic/history'
import { clampStart, initialStart, octavesFor, offscreen, recenter } from '../../components/keyboard/range'
import { EMPTY_MIDI, parseMidiMessage, reduceMidi, sounding, type MidiMessage, type MidiState } from './midiState'

const run = (msgs: MidiMessage[], sustain = false) => {
  let s: MidiState = EMPTY_MIDI
  const released: number[] = []
  msgs.forEach((m, i) => {
    const r = reduceMidi(s, m, sustain)
    s = r.state
    if (r.released) released.push(i)
  })
  return { s, released }
}
const on = (note: number): MidiMessage => ({ type: 'on', note })
const off = (note: number): MidiMessage => ({ type: 'off', note })

describe('MIDI 메시지', () => {
  it('모든 채널의 노트 온/오프, 벨로시티 0은 오프, CC64', () => {
    expect(parseMidiMessage([0x90, 60, 100])).toEqual({ type: 'on', note: 60 })
    expect(parseMidiMessage([0x9f, 60, 1])).toEqual({ type: 'on', note: 60 })
    expect(parseMidiMessage([0x93, 60, 0])).toEqual({ type: 'off', note: 60 })
    expect(parseMidiMessage([0x85, 60, 64])).toEqual({ type: 'off', note: 60 })
    expect(parseMidiMessage([0xb0, 64, 127])).toEqual({ type: 'pedal', down: true })
    expect(parseMidiMessage([0xb2, 64, 10])).toEqual({ type: 'pedal', down: false })
    expect(parseMidiMessage([0xb0, 1, 127])).toBeNull()
    expect(parseMidiMessage([0xf8])).toBeNull()
  })
})

describe('손을 떼도 코드 유지', () => {
  it('떼는 동안에는 코드가 바뀌지 않고, 모두 떼면 기록 시점', () => {
    const r = run([on(60), on(64), on(67), off(67), off(64), off(60)])
    expect(r.s.chord).toEqual([60, 64, 67])
    expect(r.released).toEqual([5])
  })
  it('다음 건반을 누르면 그 순간 울리는 음으로 바뀐다', () => {
    const r = run([on(60), on(64), off(60), off(64), on(62)])
    expect(r.s.chord).toEqual([62])
  })
  it('누른 채로 음을 더하면 코드가 커진다', () => {
    expect(run([on(60), on(64), on(67), on(70)]).s.chord).toEqual([60, 64, 67, 70])
  })
})

describe('서스테인 페달', () => {
  const pedal = (down: boolean): MidiMessage => ({ type: 'pedal', down })
  it('옵션이 켜져 있으면 페달을 밟은 동안 뗀 음도 울리는 것으로 본다', () => {
    const r = run([pedal(true), on(48), off(48), on(64), on(67)], true)
    expect(r.s.chord).toEqual([48, 64, 67])
    expect(r.released).toEqual([])
    const up = reduceMidi(r.s, pedal(false), true)
    expect(sounding(up.state)).toEqual([64, 67])
  })
  it('페달을 떼고 모두 떼면 기록 시점', () => {
    const r = run([pedal(true), on(60), off(60), pedal(false)], true)
    expect(r.released).toEqual([3])
  })
  it('옵션이 꺼져 있으면 페달을 무시한다', () => {
    const r = run([pedal(true), on(48), off(48), on(64)], false)
    expect(r.s.chord).toEqual([64])
  })
})

describe('가상건반 범위', () => {
  it('흰 건반 최소 폭 (마우스 24px, 터치 40px)으로 옥타브 수', () => {
    expect(octavesFor(1200, false)).toBe(4)
    expect(octavesFor(600, false)).toBe(3)
    expect(octavesFor(400, false)).toBe(2)
    expect(octavesFor(300, false)).toBe(1)
    expect(octavesFor(328, true)).toBe(1)
    expect(octavesFor(700, true)).toBe(2)
  })
  it('처음에는 C4가 보이는 구간, 줄어들 때 가운데 유지, 88건반 안', () => {
    expect(initialStart(1)).toBe(60)
    expect(initialStart(4)).toBe(48)
    expect(recenter(48, 4, 2)).toBe(60)
    expect(recenter(60, 1, 4)).toBe(48)
    expect(clampStart(0, 1)).toBe(12)
    expect(clampStart(120, 4)).toBe(60)
  })
  it('화면 밖 누적 음의 개수와 이동 위치', () => {
    const o = offscreen([36, 40, 62, 90], 60, 1)
    expect(o.below).toBe(2)
    expect(o.above).toBe(1)
    expect(o.toBelow).toBe(36)
    expect(o.toAbove).toBe(84)
  })
})

describe('진행 기록', () => {
  const n = (...midis: number[]) => midis.map((midi) => ({ midi }))
  it('같은 코드가 연속이면 한 번만, 최근 8개', () => {
    let h: HistoryEntry[] = []
    h = pushHistory(h, n(60, 64, 67))
    h = pushHistory(h, n(48, 64, 67, 72))
    expect(h.length).toBe(1)
    for (let i = 0; i < 10; i++) h = pushHistory(h, n(50 + i, 54 + i))
    expect(h.length).toBe(HISTORY_MAX)
    expect(chordKey(h[h.length - 1].notes)).toBe(chordKey(n(59, 63)))
  })
  it('전위가 다르면 다른 코드', () => {
    expect(chordKey(n(60, 64, 67))).not.toBe(chordKey(n(64, 67, 72)))
  })
})
