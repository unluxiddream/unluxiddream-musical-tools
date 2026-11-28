/**
 * 리듬 스케줄러의 데이터 구조.
 *
 * 엔진(LookaheadScheduler)은 "마디 공급자(BarProvider)"에게서 마디를 하나씩 받아, 그 안의 클릭을
 * AudioContext 시각에 맞춰 예약만 한다. 마디의 의미(박자, 폴리리듬, 변박 블록)는 공급자가 정한다.
 *
 *   일반 메트로놈: 같은 마디를 반복해서 돌려주는 공급자
 *   폴리리듬(2차): 레이어 0과 1의 클릭이 섞인 마디를 돌려주는 공급자
 *   변박(2차):     블록 목록을 차례로 돌려주고, 끝나면 반복하거나 null을 돌려주는 공급자
 */
import type { SoundId } from '../sounds'

/** 클릭의 강세 레벨. 소리의 음높이와 볼륨이 레벨마다 다르다 (강 > 중 > 약 > 세분) */
export type ClickLevel = 'strong' | 'medium' | 'weak' | 'sub'

export interface Click {
  /** 마디 시작부터의 시각(초) */
  at: number
  level: ClickLevel
  /** 레이어 번호 (일반 메트로놈은 0, 폴리리듬은 0과 1) */
  layer: number
  sound: SoundId
  /** -1(왼쪽) ~ 1(오른쪽) */
  pan: number
  /** 화면 표시용 박 번호 */
  beat?: number
}

export interface BarInfo {
  /** 마디 길이(초) */
  duration: number
  /** at 오름차순 */
  clicks: Click[]
  /**
   * 재생 중 설정 변경을 적용할 수 있는 지점 (마디 시작부터의 초, 오름차순, 첫 값은 0).
   * 일반 메트로놈은 각 박의 시작이고, 화면의 박 표시도 이 지점에서 바뀐다.
   */
  cuts: number[]
  /** 화면에 그릴 박 수 (보통 cuts.length) */
  beats: number
  /** 화면용 부가 정보 (예비박 여부, 변박 블록 번호 등). 엔진은 해석하지 않는다 */
  meta?: Readonly<Record<string, unknown>>
}

export interface BarProvider {
  /**
   * index번째 마디(0부터). 같은 index를 다시 물을 수 있다 (재생 중 설정이 바뀌어 다시 계획할 때).
   * null이면 재생 끝 (반복하지 않는 변박 시퀀스).
   */
  barAt(index: number): BarInfo | null
}

/** 화면 표시용 이벤트. 소리가 실제로 나는 시각(time)에 맞춰 꺼내 쓴다 */
export type ScheduleEvent =
  | { kind: 'cut'; time: number; barIndex: number; cut: number; bar: BarInfo }
  | { kind: 'click'; time: number; barIndex: number; click: Click; bar: BarInfo }
  | { kind: 'end'; time: number; barIndex: number }
