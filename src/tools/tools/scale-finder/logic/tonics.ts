import { nameText, type Letter, type PitchName } from '../../../../music/pitch'

/** 사전 모드의 으뜸음 철자 17개. id는 주소에 쓴다 (s = ♯, b = ♭) */
export const TONIC_IDS = ['C', 'Cs', 'Db', 'D', 'Ds', 'Eb', 'E', 'F', 'Fs', 'Gb', 'G', 'Gs', 'Ab', 'A', 'As', 'Bb', 'B'] as const
export type TonicId = (typeof TONIC_IDS)[number]

export function tonicFromId(id: string): PitchName | null {
  if (!(TONIC_IDS as readonly string[]).includes(id)) return null
  return { letter: id[0] as Letter, acc: id[1] === 's' ? 1 : id[1] === 'b' ? -1 : 0 }
}

export function tonicId(p: PitchName): TonicId | null {
  const id = `${p.letter}${p.acc === 1 ? 's' : p.acc === -1 ? 'b' : ''}`
  return (TONIC_IDS as readonly string[]).includes(id) ? (id as TonicId) : null
}

export function tonicLabel(id: TonicId): string {
  return nameText(tonicFromId(id)!)
}
