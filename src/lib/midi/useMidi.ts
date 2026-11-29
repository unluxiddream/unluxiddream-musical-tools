import { useCallback, useEffect, useRef, useState } from 'react'
import { EMPTY_MIDI, parseMidiMessage, reduceMidi, sounding, type MidiState } from './midiState'

export type MidiStatus = 'unsupported' | 'idle' | 'requesting' | 'denied' | 'ready'

export interface MidiDevice {
  id: string
  name: string
}

interface Options {
  sustain: boolean
  deviceId: string
  onNoteOn?: (note: number) => void
  onRelease?: (chord: readonly number[]) => void
}

export function midiSupported(): boolean {
  return typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator
}

export function useMidi(opts: Options) {
  const [status, setStatus] = useState<MidiStatus>(() => (midiSupported() ? 'idle' : 'unsupported'))
  const [devices, setDevices] = useState<MidiDevice[]>([])
  const [state, setState] = useState<MidiState>(EMPTY_MIDI)
  const accessRef = useRef<MIDIAccess | null>(null)
  const stateRef = useRef<MidiState>(EMPTY_MIDI)
  const optsRef = useRef(opts)

  useEffect(() => {
    optsRef.current = opts
  })

  const onMessage = useCallback((e: MIDIMessageEvent) => {
    if (!e.data) return
    const msg = parseMidiMessage(e.data)
    if (!msg) return
    const prev = stateRef.current
    const r = reduceMidi(prev, msg, optsRef.current.sustain)
    stateRef.current = r.state
    setState(r.state)
    if (msg.type === 'on') optsRef.current.onNoteOn?.(msg.note)
    if (r.released) optsRef.current.onRelease?.(r.state.chord)
  }, [])

  const attach = useCallback(() => {
    const access = accessRef.current
    if (!access) return
    const list: MidiDevice[] = []
    access.inputs.forEach((input) => {
      list.push({ id: input.id, name: input.name || input.id })
      const selected = optsRef.current.deviceId === 'all' || optsRef.current.deviceId === input.id
      input.onmidimessage = selected ? onMessage : null
    })
    setDevices(list)
  }, [onMessage])

  const connect = useCallback(() => {
    if (!midiSupported() || accessRef.current) return
    setStatus('requesting')
    navigator
      .requestMIDIAccess()
      .then((access) => {
        accessRef.current = access
        access.onstatechange = () => attach()
        attach()
        setStatus('ready')
      })
      .catch(() => setStatus('denied'))
  }, [attach])

  useEffect(() => {
    if (!midiSupported()) return
    const perms = navigator.permissions as Permissions | undefined
    perms
      ?.query({ name: 'midi' as PermissionName })
      .then((p) => {
        if (p.state === 'granted') connect()
      })
      .catch(() => {})
  }, [connect])

  useEffect(() => {
    attach()
  }, [opts.deviceId, attach])

  useEffect(() => {
    if (opts.sustain) return
    const s = stateRef.current
    if (s.sustained.size === 0) return
    const next = { ...s, sustained: new Set<number>() }
    stateRef.current = next
    setState(next)
  }, [opts.sustain])

  useEffect(
    () => () => {
      const access = accessRef.current
      if (!access) return
      access.onstatechange = null
      access.inputs.forEach((i) => (i.onmidimessage = null))
    },
    [],
  )

  return {
    status,
    devices,
    connect,
    chord: state.chord,
    sounding: sounding(state),
  }
}
