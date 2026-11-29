import { transpose } from '@tonaljs/note'
import {
  defaultName,
  fifths,
  fromTonal,
  LETTER_PC,
  LETTERS,
  mod12,
  pitchClass,
  placeAtMidi,
  tonalName,
  type PitchName,
  type SpelledPitch,
} from '../../../../music/pitch'
import { CHORD_TYPES, type ChordFamily, type ChordType, type Tone, type ToneRole } from './chordTypes'
import {
  BORROW_ORDER,
  COMMON_BORROW,
  scaleNames,
  scalePcs,
  secondaryTargets,
  signatureFifths,
  type Key,
  type Mode,
} from './keys'
import { AUG6_NOT_ON_FLAT6, FAMILY, familyOrder, KEY, score, SPELLING, type Notation } from './rank'

export interface InputNote {
  midi: number
  name?: PitchName
}

export interface AnalyzeOptions {
  key: Key | null
  notation: Notation
}

export type Aug6 = 'It' | 'Fr' | 'Ger'

export type Func =
  | { kind: 'none' }
  | { kind: 'diatonic'; degree: number }
  | { kind: 'secondary'; fn: 'V' | 'vii'; target: number }
  | { kind: 'borrowed'; mode: Mode; degree: number }
  | { kind: 'neapolitan' }
  | { kind: 'aug6'; which: Aug6 }
  | { kind: 'cad64' }
  | { kind: 'other' }

export interface ChordTone {
  pc: number
  name: PitchName
  deg: string
  role: ToneRole
}

export interface Candidate {
  id: string
  type: ChordType | null
  family: ChordFamily
  rootPc: number
  root: PitchName
  bass: ChordTone
  inversion: number
  omitted: string[]
  omittedSilent: number
  tones: ChordTone[]
  func: Func
  score: number
}

export type Analysis =
  | { kind: 'empty' }
  | { kind: 'single'; note: SpelledPitch }
  | { kind: 'interval'; low: SpelledPitch; high: SpelledPitch; candidates: Candidate[] }
  | { kind: 'chord'; candidates: Candidate[] }

interface Match {
  type: ChordType
  rootPc: number
  map: Map<number, Tone>
  omitted: Tone[]
}

function matchTypes(pcs: Set<number>): Match[] {
  const out: Match[] = []
  for (const rootPc of pcs) {
    for (const type of CHORD_TYPES) {
      const bySemi = new Map(type.tones.map((t) => [t.semi, t]))
      const map = new Map<number, Tone>()
      let ok = true
      for (const pc of pcs) {
        const tone = bySemi.get(mod12(pc - rootPc))
        if (!tone) {
          ok = false
          break
        }
        map.set(pc, tone)
      }
      if (!ok) continue
      const present = new Set([...map.values()])
      const missing = type.tones.filter((t) => !present.has(t))
      if (missing.some((t) => !t.omit)) continue
      out.push({ type, rootPc, map, omitted: missing })
    }
  }
  return out
}

const relSemi = (pc: number, key: Key) => mod12(pc - pitchClass(key.tonic))

function isSubset(pcs: Set<number>, scale: Set<number>): boolean {
  for (const p of pcs) if (!scale.has(p)) return false
  return true
}

function degreeIn(rootPc: number, key: Key, mode: Mode): number {
  const k = { tonic: key.tonic, mode }
  const names = scaleNames(k)
  return names.findIndex((n) => pitchClass(n) === mod12(rootPc))
}

function keyFuncs(m: Match, pcs: Set<number>, key: Key): Func[] {
  const id = m.type.id
  if (isSubset(pcs, scalePcs(key))) return [{ kind: 'diatonic', degree: degreeIn(m.rootPc, key, key.mode) }]
  if (key.mode === 'minor' && id === 'maj' && relSemi(m.rootPc, key) === 3) return [{ kind: 'diatonic', degree: 2 }]

  const out: Func[] = []
  const names = scaleNames(key)
  if (id === 'maj' || id === '7') {
    for (const t of secondaryTargets(key)) {
      if (pitchClass(names[t]) === mod12(m.rootPc - 7)) out.push({ kind: 'secondary', fn: 'V', target: t })
    }
  }
  if (id === 'dim' || id === 'dim7' || id === 'm7b5') {
    for (const t of secondaryTargets(key)) {
      if (pitchClass(names[t]) === mod12(m.rootPc + 1)) out.push({ kind: 'secondary', fn: 'vii', target: t })
    }
  }
  if (id === 'maj' && relSemi(m.rootPc, key) === 1) out.push({ kind: 'neapolitan' })
  for (const mode of BORROW_ORDER) {
    if (mode === key.mode) continue
    const k = { tonic: key.tonic, mode }
    if (isSubset(pcs, scalePcs(k))) {
      out.push({ kind: 'borrowed', mode, degree: degreeIn(m.rootPc, key, mode) })
      break
    }
  }
  return out.length ? out : [{ kind: 'other' }]
}

function keyPenalty(f: Func, typeId: string | null): number {
  switch (f.kind) {
    case 'none':
    case 'diatonic':
      return KEY.diatonic
    case 'secondary':
      return typeId === 'maj' || typeId === 'dim' ? KEY.secondaryTriad : KEY.secondarySeventh
    case 'neapolitan':
    case 'aug6':
      return KEY.special
    case 'borrowed':
      return COMMON_BORROW.has(f.mode) ? KEY.borrowedCommon : KEY.borrowedRare
    case 'cad64':
      return KEY.cadential64
    case 'other':
      return KEY.other
  }
}

function closestToKey(pc: number, key: Key): PitchName {
  const center = signatureFifths(key) + 2
  const options: PitchName[] = []
  for (const letter of LETTERS) for (const acc of [0, -1, 1]) if (mod12(LETTER_PC[letter] + acc) === mod12(pc)) options.push({ letter, acc })
  return options.sort((a, b) => Math.abs(fifths(a) - center) - Math.abs(fifths(b) - center) || Math.abs(a.acc) - Math.abs(b.acc))[0]
}

function tr(name: PitchName, iv: string): PitchName | null {
  const n = fromTonal(transpose(tonalName(name), iv))
  return n && Math.abs(n.acc) <= 2 ? n : null
}

function rootSpelling(rootPc: number, f: Func, key: Key | null, inputNames: Map<number, PitchName>): PitchName {
  if (key) {
    const names = scaleNames(key)
    let n: PitchName | null = null
    if (f.kind === 'diatonic') n = names[f.degree] ?? null
    else if (f.kind === 'borrowed') n = scaleNames({ tonic: key.tonic, mode: f.mode })[f.degree] ?? null
    else if (f.kind === 'secondary') n = tr(names[f.target], f.fn === 'V' ? '5P' : '7M')
    else if (f.kind === 'neapolitan') n = tr(key.tonic, '2m')
    else if (f.kind === 'cad64') n = key.tonic
    if (n && pitchClass(n) === mod12(rootPc)) return n
  }
  const typed = inputNames.get(mod12(rootPc))
  if (typed) return typed
  return key ? closestToKey(rootPc, key) : defaultName(rootPc)
}

function spellTone(root: PitchName, tone: Tone, pc: number): PitchName {
  return tr(root, tone.iv) ?? defaultName(pc)
}

function mismatches(tones: readonly { pc: number; name: PitchName }[], inputNames: Map<number, PitchName>): number {
  let n = 0
  for (const t of tones) {
    const typed = inputNames.get(t.pc)
    if (typed && (typed.letter !== t.name.letter || typed.acc !== t.name.acc)) n++
  }
  return n
}

const INVERSION_OF: Record<ToneRole, number> = { root: 0, third: 1, fifth: 2, seventh: 3, ext: 4 }

function buildCandidate(m: Match, f: Func, ctx: Ctx): Candidate {
  const root = rootSpelling(m.rootPc, f, ctx.key, ctx.inputNames)
  const tones: ChordTone[] = [...m.map.entries()].map(([pc, t]) => ({ pc, name: spellTone(root, t, pc), deg: t.deg, role: t.role }))
  const bass = tones.find((t) => t.pc === ctx.bassPc)!
  const inversion = INVERSION_OF[bass.role]
  const omitted = m.omitted.filter((t) => t.omit === 'label').map((t) => t.deg)
  const omittedSilent = m.omitted.filter((t) => t.omit === 'silent').length
  const s = score({
    spellingMismatch: mismatches(tones, ctx.inputNames),
    bias: m.type.bias ?? 0,
    family: m.type.family,
    tensions: m.type.tensions,
    inverted: inversion !== 0,
    omitLabeled: omitted.length,
    omitSilent: omittedSilent,
    keyPenalty: ctx.key ? keyPenalty(f, m.type.id) : 0,
    notation: ctx.notation,
  })
  return {
    id: `${m.rootPc}:${m.type.id}:${f.kind}:${'degree' in f ? f.degree : ''}${'target' in f ? f.target : ''}${'mode' in f ? f.mode : ''}`,
    type: m.type,
    family: m.type.family,
    rootPc: m.rootPc,
    root,
    bass,
    inversion,
    omitted,
    omittedSilent,
    tones,
    func: f,
    score: s,
  }
}

const AUG6: Record<Aug6, { iv: string; deg: string }[]> = {
  It: [
    { iv: '6m', deg: '♭6' },
    { iv: '1P', deg: '1' },
    { iv: '4A', deg: '#4' },
  ],
  Fr: [
    { iv: '6m', deg: '♭6' },
    { iv: '1P', deg: '1' },
    { iv: '2M', deg: '2' },
    { iv: '4A', deg: '#4' },
  ],
  Ger: [
    { iv: '6m', deg: '♭6' },
    { iv: '1P', deg: '1' },
    { iv: '3m', deg: '♭3' },
    { iv: '4A', deg: '#4' },
  ],
}

function aug6Candidates(pcs: Set<number>, ctx: Ctx): Candidate[] {
  const key = ctx.key!
  const out: Candidate[] = []
  for (const which of ['It', 'Fr', 'Ger'] as const) {
    const tones = AUG6[which].map((x) => {
      const name = tr(key.tonic, x.iv) ?? key.tonic
      return { pc: pitchClass(name), name, deg: x.deg, role: (x.deg === '♭6' ? 'root' : 'ext') as ToneRole }
    })
    const set = new Set(tones.map((t) => t.pc))
    if (set.size !== pcs.size || [...pcs].some((p) => !set.has(p))) continue
    const bass = tones.find((t) => t.pc === ctx.bassPc)!
    const s = KEY.special + FAMILY.seventh + (bass.deg === '♭6' ? 0 : AUG6_NOT_ON_FLAT6) + mismatches(tones, ctx.inputNames) * SPELLING
    out.push({
      id: `aug6:${which}`,
      type: null,
      family: 'seventh',
      rootPc: tones[0].pc,
      root: tones[0].name,
      bass,
      inversion: bass.deg === '♭6' ? 0 : 4,
      omitted: [],
      omittedSilent: 0,
      tones,
      func: { kind: 'aug6', which },
      score: s,
    })
  }
  return out
}

interface Ctx {
  key: Key | null
  notation: Notation
  bassPc: number
  inputNames: Map<number, PitchName>
}

function sortCandidates(cs: Candidate[]): Candidate[] {
  return cs.sort(
    (a, b) =>
      a.score - b.score ||
      familyOrder(a.family) - familyOrder(b.family) ||
      a.inversion - b.inversion ||
      a.rootPc - b.rootPc ||
      a.id.localeCompare(b.id),
  )
}

export function noteSpelling(n: InputNote, key: Key | null): PitchName {
  return n.name ?? (key ? closestToKey(n.midi, key) : defaultName(n.midi))
}

export function analyze(notes: readonly InputNote[], opts: AnalyzeOptions): Analysis {
  if (notes.length === 0) return { kind: 'empty' }
  const sorted = [...notes].sort((a, b) => a.midi - b.midi)
  const bass = sorted[0]
  const pcs = new Set(sorted.map((n) => mod12(n.midi)))
  const inputNames = new Map<number, PitchName>()
  for (const n of sorted) if (n.name && !inputNames.has(mod12(n.midi))) inputNames.set(mod12(n.midi), n.name)

  if (pcs.size === 1) return { kind: 'single', note: placeAtMidi(noteSpelling(bass, opts.key), bass.midi) }

  const ctx: Ctx = { key: opts.key, notation: opts.notation, bassPc: mod12(bass.midi), inputNames }
  const matches = matchTypes(pcs)
  const out: Candidate[] = []
  for (const m of matches) {
    if (pcs.size === 2 && !(m.type.id === '5' && m.rootPc === ctx.bassPc)) continue
    const funcs: Func[] = opts.key ? keyFuncs(m, pcs, opts.key) : [{ kind: 'none' }]
    for (const f of funcs) out.push(buildCandidate(m, f, ctx))
    if (
      opts.key &&
      funcs[0].kind === 'diatonic' &&
      funcs[0].degree === 0 &&
      (m.type.id === 'maj' || m.type.id === 'min') &&
      m.map.get(ctx.bassPc)?.role === 'fifth'
    ) {
      out.push(buildCandidate(m, { kind: 'cad64' }, ctx))
    }
  }
  if (opts.key && pcs.size >= 3) out.push(...aug6Candidates(pcs, ctx))

  const candidates = sortCandidates(out)
  if (pcs.size === 2) {
    const other = sorted.find((n) => mod12(n.midi) !== ctx.bassPc)!
    const lowName = candidates[0]?.tones.find((t) => t.pc === ctx.bassPc)?.name ?? noteSpelling(bass, opts.key)
    const highName = candidates[0]?.tones.find((t) => t.pc === mod12(other.midi))?.name ?? noteSpelling(other, opts.key)
    return {
      kind: 'interval',
      low: placeAtMidi(bass.name ?? lowName, bass.midi),
      high: placeAtMidi(other.name ?? highName, other.midi),
      candidates,
    }
  }
  return { kind: 'chord', candidates }
}

export function spellNotes(notes: readonly InputNote[], c: Candidate | null, key: Key | null): SpelledPitch[] {
  return [...notes]
    .sort((a, b) => a.midi - b.midi)
    .map((n) => {
      const tone = c?.tones.find((t) => t.pc === mod12(n.midi))
      return placeAtMidi(tone?.name ?? noteSpelling(n, key), n.midi)
    })
}

