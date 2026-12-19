import { isBlack, KEY_LETTERS, pcName, solfegeName } from '../logic/names'
import s from '../AbsolutePitchTool.module.css'

/** selected: 다성에서 제출 전에 켜 둔 건반 */
export type KeyMark = 'correct' | 'answer' | 'wrong' | 'selected'

/** 검은건반이 놓이는 흰건반 경계 (왼쪽부터 몇 번째 흰건반 뒤인지) */
const BLACK_AFTER: Record<number, number> = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 }
const PCS = Array.from({ length: 12 }, (_, i) => i)

/**
 * 답 입력용 한 옥타브 건반 (C~B). 모바일에서도 누르기 쉽게 크게.
 * 정답 공개 뒤에는 marks로 색을 칠한다: 맞힌 음은 청록, 틀리면 정답 연한 청록 + 고른 음 빨강.
 */
export function OctaveKeyboard({
  label,
  syllables,
  marks,
  toggle = false,
  onPress,
}: {
  label: string
  /** 계이름 (언어별 흰건반 7개). 최하·하에서만 주고, 그 밖에는 null */
  syllables: readonly string[] | null
  marks: Partial<Record<number, KeyMark>>
  /** 눌러 켜고 끄는 건반 (다성). 켜진 상태를 aria-pressed로 알린다 */
  toggle?: boolean
  onPress: (pc: number) => void
}) {
  const markClass = (pc: number) => {
    const m = marks[pc]
    return m === 'correct' ? s.keyCorrect : m === 'answer' ? s.keyAnswer : m === 'wrong' ? s.keyWrong : m === 'selected' ? s.keySelected : ''
  }
  const key = (pc: number, cls: string, style?: React.CSSProperties) => (
    <button
      key={pc}
      type="button"
      className={`${cls} ${markClass(pc)}`}
      style={style}
      aria-label={syllables ? `${pcName(pc)} ${solfegeName(pc, syllables)}` : pcName(pc)}
      aria-keyshortcuts={KEY_LETTERS[pc]}
      aria-pressed={toggle ? marks[pc] === 'selected' : undefined}
      // 마우스·터치로 눌러도 포커스를 가져가지 않는다. 정답 공개 뒤 건반을 눌러 비교한 다음 Enter로 다음 문제로 넘어갈 수 있게
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onPress(pc)}
    >
      <span className={s.keyText} aria-hidden="true">
        {/* 음이름(C, C♯…)은 보이지 않는다. 계이름은 최하·하에서만 */}
        {syllables && <span className={s.keySolfege}>{solfegeName(pc, syllables)}</span>}
        <span className={s.keyShortcut}>{KEY_LETTERS[pc]}</span>
      </span>
    </button>
  )
  return (
    <div className={s.octave} role="group" aria-label={label}>
      {/* 읽는 순서는 반음 순서(C, C♯, D …). 검은건반은 위치만 겹쳐 놓는다 */}
      {PCS.map((pc) =>
        isBlack(pc)
          ? key(pc, s.black, { left: `calc(${(BLACK_AFTER[pc] / 7) * 100}% - var(--black-w) / 2)` })
          : key(pc, s.white),
      )}
    </div>
  )
}
