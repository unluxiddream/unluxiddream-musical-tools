import { inputOctave, LETTER_PC, LETTERS, midiOf, mod12, PIANO_HIGH, PIANO_LOW, pitchClass, type OctaveNaming, type PitchName, type SpelledPitch } from '../pitch'
import { ENGLISH, GERMAN, KOREAN_NAMES, KOREAN_SOLFEGE, MAJOR_STEPS, SYSTEMS, WORD_SUFFIXES, type NameSystem, type NotationSystem, type SolfegeSystem } from './tables'

export interface ParseOptions {
  naming: OctaveNaming
  german: boolean
  movableDo: PitchName | null
}

export type ParseErrorReason = 'unknown' | 'german' | 'range' | 'accidental'

export interface ParseError {
  start: number
  end: number
  text: string
  reason: ParseErrorReason
}

export interface ParseResult {
  notes: SpelledPitch[]
  errors: ParseError[]
}

interface Token {
  start: number
  end: number
  text: string
}

const SEPARATOR = /[\s,，、]+/g

function tokenize(input: string): Token[] {
  const out: Token[] = []
  let last = 0
  for (const m of input.matchAll(SEPARATOR)) {
    if (m.index > last) out.push({ start: last, end: m.index, text: input.slice(last, m.index) })
    last = m.index + m[0].length
  }
  if (last < input.length) out.push({ start: last, end: input.length, text: input.slice(last) })
  const merged: Token[] = []
  for (const t of out) {
    const word = t.text.normalize('NFC').toLowerCase()
    const prev = merged[merged.length - 1]
    if (prev && WORD_SUFFIXES.some((w) => w.text === word)) {
      merged[merged.length - 1] = { start: prev.start, end: t.end, text: prev.text + t.text }
    } else merged.push(t)
  }
  return merged
}

type Match = { kind: 'name'; name: PitchName; system: NameSystem } | { kind: 'solfege'; degree: number; acc: number; system: SolfegeSystem }

const byLength = <T extends { text: string }>(xs: readonly T[]) => [...xs].sort((a, b) => b.text.length - a.text.length)

function matchSystem(core: string, s: NotationSystem): Match | null {
  const prefixes = s.kind === 'name' ? [{ text: '', acc: 0 }, ...byLength(s.prefixes ?? [])] : [{ text: '', acc: 0 }]
  const suffixes = s.suffixes ?? []
  for (const p of prefixes) {
    if (!core.startsWith(p.text)) continue
    const rest = core.slice(p.text.length)
    for (const e of byLength<{ text: string }>(s.entries)) {
      if (!rest.startsWith(e.text)) continue
      const tail = rest.slice(e.text.length)
      let acc = p.acc
      if (tail) {
        const suf = suffixes.find((x) => x.text === tail)
        if (!suf) continue
        acc += suf.acc
      }
      if (s.kind === 'name') {
        const entry = e as NameSystem['entries'][number]
        acc += entry.acc
        if (acc < -2 || acc > 2) return null
        return { kind: 'name', name: { letter: entry.letter, acc }, system: s }
      }
      return { kind: 'solfege', degree: (e as SolfegeSystem['entries'][number]).degree, acc, system: s }
    }
  }
  return null
}

function solfegeToName(degree: number, acc: number, movable: PitchName | null): PitchName | null {
  if (!movable) return { letter: LETTERS[degree], acc }
  const letter = LETTERS[(LETTERS.indexOf(movable.letter) + degree) % 7]
  const target = pitchClass(movable) + MAJOR_STEPS[degree] + acc
  let a = mod12(target - LETTER_PC[letter])
  if (a > 6) a -= 12
  return a >= -2 && a <= 2 ? { letter, acc: a } : null
}

export function parseNotes(input: string, opts: ParseOptions): ParseResult {
  const tokens = tokenize(input)
  const systems = SYSTEMS.filter((s) => s.kind !== 'name' || !s.german || opts.german)
  const errors: ParseError[] = []

  const matched = tokens.map((tok) => {
    const norm = tok.text.normalize('NFC')
    const m = /^(.*?)(\d+)?$/u.exec(norm)!
    const core = m[1].toLowerCase()
    const octave = m[2] !== undefined ? Number(m[2]) : null
    const all = systems.map((s) => matchSystem(core, s)).filter((x): x is Match => x !== null)
    return { tok, core, octave, all }
  })

  const usesKoreanNames = matched.some(
    (x) => x.all.some((a) => a.system === KOREAN_NAMES) && !x.all.some((a) => a.system === KOREAN_SOLFEGE),
  )

  const notes: SpelledPitch[] = []
  let prevMidi: number | null = null
  for (const x of matched) {
    let pick: Match | undefined = x.all[0]
    const both = x.all.some((a) => a.system === KOREAN_NAMES) && x.all.some((a) => a.system === KOREAN_SOLFEGE)
    if (both) pick = x.all.find((a) => a.system === (usesKoreanNames ? KOREAN_NAMES : KOREAN_SOLFEGE))
    if (!pick) {
      const germanOnly = !opts.german && matchSystem(x.core, GERMAN) && !matchSystem(x.core, ENGLISH)
      errors.push({ ...x.tok, reason: germanOnly ? 'german' : 'unknown' })
      continue
    }
    const name = pick.kind === 'name' ? pick.name : solfegeToName(pick.degree, pick.acc, opts.movableDo)
    if (!name) {
      errors.push({ ...x.tok, reason: 'accidental' })
      continue
    }
    let p: SpelledPitch
    if (x.octave !== null) {
      p = { ...name, octave: inputOctave(x.octave, opts.naming) }
    } else if (prevMidi === null) {
      p = { ...name, octave: 4 }
    } else {
      let o = Math.floor(prevMidi / 12) - 2
      p = { ...name, octave: o }
      while (midiOf(p) <= prevMidi) p = { ...name, octave: ++o }
    }
    const midi = midiOf(p)
    if (midi < PIANO_LOW || midi > PIANO_HIGH) {
      errors.push({ ...x.tok, reason: 'range' })
      continue
    }
    notes.push(p)
    prevMidi = midi
  }
  return { notes, errors }
}
