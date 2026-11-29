import type { PitchName } from '../../../../music/pitch'
import { SCALE_BY_ID } from '../data/scales'
import { tonicFromId, tonicId, type TonicId } from './tonics'

/** 사전 모드 주소: /tools/scale-finder/dictionary?tonic=Fs&scale=dorian. 잘못된 값은 무시한다 */
export interface DictionaryParams {
  tonic: TonicId | null
  scaleId: string | null
}

export function parseDictionaryParams(params: URLSearchParams): DictionaryParams {
  const t = params.get('tonic')
  const sc = params.get('scale')
  return {
    tonic: t && tonicFromId(t) ? (t as TonicId) : null,
    scaleId: sc && SCALE_BY_ID.has(sc) ? sc : null,
  }
}

/** 철자가 17개 안에 없으면 (E♯, C♭ 등) 같은 소리의 다른 철자로는 바꾸지 않고 null */
export function dictionaryQuery(tonic: PitchName, scaleId: string): string | null {
  const id = tonicId(tonic)
  if (!id) return null
  return `?tonic=${id}&scale=${encodeURIComponent(scaleId)}`
}
