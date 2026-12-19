import { useContext, useEffect, useRef } from 'react'
import { fmt, useStrings } from '../../../../i18n'
import { mod12 } from '../../../../music/pitch'
import { isTextEntry } from '../../../../quiz/keys'
import type { AnswerInputProps, FeedbackProps, Grade } from '../../../../quiz/types'
import { KEY_LETTERS, pcLabel } from '../logic/names'
import { LEVELS, type PitchAnswer, type PitchQuestion } from '../logic/questions'
import { PitchContext } from './context'
import { OctaveKeyboard, type KeyMark } from './OctaveKeyboard'
import s from '../AbsolutePitchTool.module.css'

/** 정답 공개 뒤 비교할 때, 문제 음과 같은 음역에서 소리 낸다 */
function nearestMidi(pc: number, around: number): number {
  const d = mod12(pc - around)
  return d > 6 ? around + d - 12 : around + d
}

/** 컴퓨터 키보드 → 음이름. 한글 입력 상태에서도 되도록 물리 키(code)로 본다 */
const KEY_PC: Record<string, number> = Object.fromEntries(KEY_LETTERS.map((k, pc) => [`Key${k}`, pc]))

/**
 * 답 입력: 한 옥타브 건반. 누르는 즉시 제출.
 * 답하기 전에는 소리를 내지 않는다 (소리를 내면 문제 음과 비교해서 맞힐 수 있으므로).
 */
export function PitchAnswerInput({ question, difficulty, answer, grade, locked, onSubmit }: AnswerInputProps<PitchQuestion, PitchAnswer, Grade>) {
  const t = useStrings().absolutePitch
  const api = useContext(PitchContext)
  const solfege = LEVELS[difficulty].solfege

  const press = (pc: number) => {
    if (!locked) {
      const onset = api?.onsetOf(question.id) ?? null
      onSubmit({ pc, time: onset === null ? 0 : Math.max(0, performance.now() - onset) })
    } else {
      api?.playNote(nearestMidi(pc, question.midi), question.timbre)
    }
  }

  // 최신 press를 ref로 잡아 두고, 리스너는 한 번만 단다
  const pressRef = useRef(press)
  useEffect(() => {
    pressRef.current = press
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTextEntry(e.target)) return
      const pc = KEY_PC[e.code]
      if (pc === undefined) return
      e.preventDefault()
      pressRef.current(pc)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const marks: Partial<Record<number, KeyMark>> =
    locked && answer && grade ? (grade.correct ? { [question.pc]: 'correct' } : { [question.pc]: 'answer', [answer.pc]: 'wrong' }) : {}

  return (
    <div className={s.answer}>
      <OctaveKeyboard label={t.keyboardLabel} syllables={solfege ? t.solfege : null} marks={marks} onPress={press} />
    </div>
  )
}

export function PitchFeedback({ question, answer, grade, difficulty }: FeedbackProps<PitchQuestion, PitchAnswer, Grade>) {
  const t = useStrings().absolutePitch
  const syllables = LEVELS[difficulty].solfege ? t.solfege : null
  return (
    <span>
      {grade.correct
        ? fmt(t.resultCorrect, { name: pcLabel(question.pc, syllables) })
        : fmt(t.resultWrong, { answer: pcLabel(question.pc, syllables), pick: pcLabel(answer.pc, syllables), n: grade.error })}
    </span>
  )
}
