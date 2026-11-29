export type ToneRole = 'root' | 'third' | 'fifth' | 'seventh' | 'ext'

export interface Tone {
  iv: string
  semi: number
  deg: string
  role: ToneRole
  omit?: 'label' | 'silent'
}

export type ChordFamily = 'triad' | 'power' | 'sus' | 'sixth' | 'seventh' | 'add' | 'tension'

export type ThirdQuality = 'maj' | 'min' | 'none'

export interface ChordType {
  id: string
  family: ChordFamily
  tones: readonly Tone[]
  tensions: number
  bias?: number
}

const T = (iv: string, semi: number, deg: string, role: ToneRole, omit?: Tone['omit']): Tone => ({ iv, semi, deg, role, omit })

const R = T('1P', 0, '1', 'root')
const M3 = T('3M', 4, '3', 'third')
const m3 = T('3m', 3, '♭3', 'third')
const P5 = T('5P', 7, '5', 'fifth')
const P5l = T('5P', 7, '5', 'fifth', 'label')
const P5s = T('5P', 7, '5', 'fifth', 'silent')
const d5 = T('5d', 6, '♭5', 'fifth')
const A5 = T('5A', 8, '#5', 'fifth')
const M2s = T('2M', 2, '2', 'third')
const P4s = T('4P', 5, '4', 'third')
const M6 = T('6M', 9, '6', 'ext')
const m7 = T('7m', 10, '♭7', 'seventh')
const M7 = T('7M', 11, '7', 'seventh')
const d7 = T('7d', 9, '♭♭7', 'seventh')
const n9 = T('2M', 2, '9', 'ext')
const n9s = T('2M', 2, '9', 'ext', 'silent')
const b9 = T('2m', 1, '♭9', 'ext')
const s9 = T('2A', 3, '#9', 'ext')
const n11 = T('4P', 5, '11', 'ext')
const n11s = T('4P', 5, '11', 'ext', 'silent')
const s11 = T('4A', 6, '#11', 'ext')
const n13 = T('6M', 9, '13', 'ext')
const b13 = T('6m', 8, '♭13', 'ext')

const C = (id: string, family: ChordFamily, tones: Tone[], tensions = 0, bias = 0): ChordType => ({ id, family, tones, tensions, bias })
const b10 = T('3m', 3, '♭10', 'ext')

const NINTHS: readonly { tones: Tone[]; alt: string[]; natural?: boolean }[] = [
  { tones: [], alt: [] },
  { tones: [n9], alt: [], natural: true },
  { tones: [b9], alt: ['♭9'] },
  { tones: [s9], alt: ['#9'] },
  { tones: [b9, s9], alt: ['♭9', '#9'] },
  { tones: [b9, n9], alt: ['♭9', '9'] },
  { tones: [n9, s9], alt: ['9', '#9'] },
]
const ELEVENTHS: readonly { tones: Tone[]; alt: string[] }[] = [
  { tones: [], alt: [] },
  { tones: [s11], alt: ['#11'] },
]
const THIRTEENTHS: readonly { tones: Tone[]; alt: string[]; natural?: boolean }[] = [
  { tones: [], alt: [] },
  { tones: [n13], alt: [], natural: true },
  { tones: [b13], alt: ['♭13'] },
]

function alteredDominants(): ChordType[] {
  const out: ChordType[] = []
  for (const nine of NINTHS) {
    for (const eleven of ELEVENTHS) {
      for (const thirteen of THIRTEENTHS) {
        const alt = [...nine.alt, ...eleven.alt, ...thirteen.alt]
        if (alt.length === 0) continue
        const base = thirteen.natural ? '13' : nine.natural ? '9' : '7'
        const implied9 = thirteen.natural && nine.tones.length === 0 ? [n9s] : []
        const ext = [...nine.tones, ...eleven.tones, ...thirteen.tones]
        const bias = base === '7' && alt.length === 1 && alt[0] === '#9' ? 1 : 0
        out.push(C(`${base}(${alt.join(',')})`, 'tension', [R, M3, P5s, m7, ...implied9, ...ext], ext.length, bias))
      }
    }
  }
  return out
}

export const CHORD_TYPES: readonly ChordType[] = [
  C('maj', 'triad', [R, M3, P5]),
  C('min', 'triad', [R, m3, P5]),
  C('dim', 'triad', [R, m3, d5]),
  C('aug', 'triad', [R, M3, A5]),
  C('sus2', 'sus', [R, M2s, P5]),
  C('sus4', 'sus', [R, P4s, P5]),
  C('5', 'power', [R, P5]),
  C('6', 'sixth', [R, M3, P5s, M6]),
  C('m6', 'sixth', [R, m3, P5s, M6]),
  C('6/9', 'sixth', [R, M3, P5s, M6, n9], 1),
  C('7', 'seventh', [R, M3, P5l, m7]),
  C('M7', 'seventh', [R, M3, P5l, M7]),
  C('m7', 'seventh', [R, m3, P5l, m7]),
  C('mM7', 'seventh', [R, m3, P5l, M7]),
  C('dim7', 'seventh', [R, m3, d5, d7]),
  C('m7b5', 'seventh', [R, m3, d5, m7]),
  C('aug7', 'seventh', [R, M3, A5, m7]),
  C('augM7', 'seventh', [R, M3, A5, M7]),
  C('7b5', 'seventh', [R, M3, d5, m7]),
  C('7sus4', 'seventh', [R, P4s, P5l, m7]),
  C('add9', 'add', [R, M3, P5, n9], 1),
  C('(♭10)', 'add', [R, M3, P5, b10], 1),
  C('7(♭10)', 'tension', [R, M3, P5s, m7, b10], 1),
  C('madd9', 'add', [R, m3, P5, n9], 1),
  C('9', 'tension', [R, M3, P5s, m7, n9], 1),
  C('M9', 'tension', [R, M3, P5s, M7, n9], 1),
  C('m9', 'tension', [R, m3, P5s, m7, n9], 1),
  C('11', 'tension', [R, T('3M', 4, '3', 'third', 'silent'), P5s, m7, n9s, n11], 2),
  C('m11', 'tension', [R, m3, P5s, m7, n9s, n11], 2),
  C('13', 'tension', [R, M3, P5s, m7, n9s, n13], 2),
  C('M13', 'tension', [R, M3, P5s, M7, n9s, n13], 2),
  C('m13', 'tension', [R, m3, P5s, m7, n9s, n11s, n13], 3),
  ...alteredDominants(),
]

export function thirdQuality(t: ChordType): ThirdQuality {
  if (t.tones.some((x) => x.role === 'third' && x.semi === 4)) return 'maj'
  if (t.tones.some((x) => x.role === 'third' && x.semi === 3)) return 'min'
  return 'none'
}

export function getType(id: string): ChordType {
  const t = CHORD_TYPES.find((x) => x.id === id)
  if (!t) throw new Error(`unknown chord type ${id}`)
  return t
}
