export type MidiMessage = { type: 'on'; note: number } | { type: 'off'; note: number } | { type: 'pedal'; down: boolean }

export function parseMidiMessage(data: ArrayLike<number>): MidiMessage | null {
  if (data.length < 2) return null
  const status = data[0] & 0xf0
  const d1 = data[1]
  const d2 = data.length > 2 ? data[2] : 0
  if (status === 0x90) return d2 > 0 ? { type: 'on', note: d1 } : { type: 'off', note: d1 }
  if (status === 0x80) return { type: 'off', note: d1 }
  if (status === 0xb0 && d1 === 64) return { type: 'pedal', down: d2 >= 64 }
  return null
}

export interface MidiState {
  down: ReadonlySet<number>
  sustained: ReadonlySet<number>
  pedal: boolean
  chord: readonly number[]
}

export const EMPTY_MIDI: MidiState = { down: new Set(), sustained: new Set(), pedal: false, chord: [] }

export function sounding(s: MidiState): number[] {
  return [...new Set([...s.down, ...s.sustained])].sort((a, b) => a - b)
}

export interface MidiStep {
  state: MidiState
  released: boolean
}

export function reduceMidi(s: MidiState, msg: MidiMessage, sustainEnabled: boolean): MidiStep {
  const before = sounding(s).length
  const down = new Set(s.down)
  const sustained = new Set(s.sustained)
  let pedal = s.pedal
  let chord = s.chord
  if (msg.type === 'on') {
    down.add(msg.note)
    sustained.delete(msg.note)
  } else if (msg.type === 'off') {
    down.delete(msg.note)
    if (sustainEnabled && pedal) sustained.add(msg.note)
  } else {
    pedal = msg.down
    if (!pedal) sustained.clear()
  }
  const next: MidiState = { down, sustained, pedal, chord }
  if (msg.type === 'on') chord = sounding(next)
  const state = { ...next, chord }
  return { state, released: before > 0 && sounding(state).length === 0 }
}
