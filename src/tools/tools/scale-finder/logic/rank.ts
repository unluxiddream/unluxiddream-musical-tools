/**
 * ★ 찾기 결과 순위 규칙. 순위를 조정하려면 이 파일만 고친다.
 *
 * 점수를 더하지 않고 아래 항목을 차례로 비교한다. 앞 항목에서 갈리면 뒤는 보지 않는다.
 *
 * 1) missing: 입력한 음 외에 스케일에 더 들어가야 하는 음의 수. 적을수록 위.
 *    (C D E G A를 넣으면 장 펜타토닉은 0, 장음계는 F, B 두 음이 더 필요해 2)
 * 2) tier: 자주 쓰는 정도. 1단계 > 2단계 > 3단계 (데이터 파일의 tier)
 * 3) size: 스케일의 음 개수. 적을수록 위.
 * 4) 데이터 파일 순서. 결과가 늘 같은 순서로 나오게 한다.
 *
 * 으뜸음 지정 없음일 때는 같은 음 구성끼리 묶는다.
 * - 묶음끼리는 위 1~3으로 비교한다. tier는 묶음 안에서 가장 자주 쓰는 스케일의 단계로 본다.
 * - 묶음 안에서는 으뜸음이 "입력에서 가장 많이 나온 음"인 것을 맨 위에,
 *   횟수가 같으면 "처음 입력한 음"인 것을 위에 둔다. (TONIC_PREFERENCE)
 *   그다음은 2) tier, 4) 데이터 순서, 마지막으로 으뜸음 순서.
 */

export const TONIC_PREFERENCE = ['mostFrequent', 'first'] as const

export interface Rankable {
  missing: number
  tier: number
  size: number
  order: number
}

export function compareMatches(a: Rankable, b: Rankable): number {
  return a.missing - b.missing || a.tier - b.tier || a.size - b.size || a.order - b.order
}

/** 묶음 안 정렬. preferred = 입력 기준으로 앞에 둘 으뜸음의 순위 (낮을수록 앞, 없으면 Infinity) */
export function compareInGroup(
  a: Rankable & { tonicPc: number },
  b: Rankable & { tonicPc: number },
  preferred: (pc: number) => number,
): number {
  return preferred(a.tonicPc) - preferred(b.tonicPc) || a.tier - b.tier || a.order - b.order || a.tonicPc - b.tonicPc
}

/** 결과가 너무 많을 때 안내하는 기준: 서로 다른 입력 음이 이 수보다 적으면 */
export const FEW_NOTES = 3

/** 1음 다른 후보는 입력 음이 이 수 이상일 때만 찾는다 (적으면 거의 모든 스케일이 해당) */
export const NEAR_MIN_NOTES = 3
