import type { SpelledPitch } from '../../music/pitch'

/** VexFlow는 오선보가 처음 화면에 나올 때만 불러온다 (코드 판별기, 스케일·모드 찾기 공용) */
export type VF = typeof import('vexflow/bravura')
let vfPromise: Promise<VF> | null = null
export const loadVF = (): Promise<VF> => (vfPromise ??= import('vexflow/bravura'))

export function vfKey(p: SpelledPitch): string {
  const acc = p.acc > 0 ? '#'.repeat(p.acc) : 'b'.repeat(-p.acc)
  return `${p.letter.toLowerCase()}${acc}/${p.octave}`
}
