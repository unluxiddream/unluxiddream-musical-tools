import { dbToGain } from '../../../../audio/gain'
import { LIMITER } from '../../../../audio/engine'
import { RANGE_DB, ORIGIN_JITTER_DB } from '../logic/questions'

/**
 * 레벨 설계.
 * 가장 큰 경우는 원본 +3 dB 무작위 + 게인 +9 dB = +12 dB.
 * 그때의 샘플 피크를 −6 dBFS로 잡는다. 마스터 리미터 임계값(−3 dBFS)보다 3 dB, 품질 기준(−1 dBFS)보다 5 dB 낮다.
 * 그래서 기준(0 dB) 피크는 −18 dBFS. 핑크노이즈의 크레스트 팩터가 약 13 dB라서 기준 RMS는 약 −31 dBFS.
 * 마스터 볼륨은 최대가 0 dB(배율 1)이므로 사용자가 볼륨을 올려도 이 값을 넘지 않는다.
 */
export const MAX_OFFSET_DB = ORIGIN_JITTER_DB + RANGE_DB
export const WORST_PEAK_DBFS = -6
export const REF_PEAK_DBFS = WORST_PEAK_DBFS - MAX_OFFSET_DB

/** 리미터 임계값보다 낮은지 확인용 */
export const LIMITER_MARGIN_DB = LIMITER.threshold - WORST_PEAK_DBFS

/** 음원의 실제 피크를 기준 피크(−18 dBFS)로 맞추는 배율 */
export function normGain(peak: number): number {
  return peak > 0 ? dbToGain(REF_PEAK_DBFS) / peak : 0
}
