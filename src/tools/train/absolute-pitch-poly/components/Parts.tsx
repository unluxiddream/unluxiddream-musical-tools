import { useContext, useEffect, useRef, useState } from 'react'
import { Button } from '../../../../components/ui/Button'
import { fmt, useStrings } from '../../../../i18n'
import { mod12 } from '../../../../music/pitch'
import { isTextEntry, ownsEnter } from '../../../../quiz/keys'
import type { AnswerInputProps, FeedbackProps } from '../../../../quiz/types'
import { KEY_LETTERS, pcLabel } from '../../absolute-pitch/logic/names'
import { OctaveKeyboard, type KeyMark } from '../../absolute-pitch/components/OctaveKeyboard'
import { LEVELS, type PolyAnswer, type PolyGrade, type PolyQuestion } from '../logic/questions'
import { PolyContext } from './context'
import s from '../AbsolutePitchPolyTool.module.css'

/** 컴퓨터 키보드 → 음이름. 한글 입력 상태에서도 되도록 물리 키(code)로 본다 */
const KEY_PC: Record<string, number> = Object.fromEntries(KEY_LETTERS.map((k, pc) => [`Key${k}`, pc]))

/** 정답 공개 뒤 포커스가 남아 있던 "다음 문제" 버튼은 문제 중에 꺼진다. 그 상태의 Enter는 제출로 받는다 */
const isDisabledButton = (el: EventTarget | null) => el instanceof HTMLButtonElement && el.disabled

/** 정답 공개 뒤 비교할 때, 문제 화음 가운데 음역에서 소리 낸다 */
function nearestMidi(pc: number, around: number): number {
  const d = mod12(pc - around)
  return d > 6 ? around + d - 12 : around + d
}

/**
 * 답 입력: 한 옥타브 건반을 눌러 켜고 끈 뒤 제출 (Enter).
 * 제출 전에는 소리를 내지 않는다. 정답 공개 뒤에는 건반을 눌러 비교하고, 아르페지오로 들을 수 있다.
 */
export function PolyAnswerInput({ question, difficulty, answer, grade, locked, onSubmit }: AnswerInputProps<PolyQuestion, PolyAnswer, PolyGrade>) {
  const t = useStrings().absolutePitchPoly
  const strings = useStrings()
  const api = useContext(PolyContext)
  const syllables = LEVELS[difficulty].solfege ? strings.absolutePitch.solfege : null

  // 선택은 문제마다 새로 시작한다
  const [sel, setSel] = useState<{ id: number; pcs: number[] }>({ id: question.id, pcs: [] })
  const picked = sel.id === question.id ? sel.pcs : []

  const toggle = (pc: number) =>
    setSel({ id: question.id, pcs: picked.includes(pc) ? picked.filter((x) => x !== pc) : [...picked, pc].sort((a, b) => a - b) })
  const clear = () => setSel({ id: question.id, pcs: [] })
  const submit = () => {
    if (locked || picked.length === 0) return
    const onset = api?.onsetOf(question.id) ?? null
    onSubmit({ pcs: picked, time: onset === null ? 0 : Math.max(0, performance.now() - onset) })
  }
  const mid = Math.round((question.midis[0] + question.midis[question.midis.length - 1]) / 2)
  const press = (pc: number) => {
    if (!locked) toggle(pc)
    else api?.playNote(nearestMidi(pc, mid))
  }
  const arpeggio = () => {
    if (locked) api?.playArpeggio(question)
  }

  // 최신 함수를 ref로 잡아 두고, 리스너는 한 번만 단다
  const handlers = useRef({ press, submit, clear, arpeggio, locked })
  useEffect(() => {
    handlers.current = { press, submit, clear, arpeggio, locked }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTextEntry(e.target)) return
      if (document.querySelector('dialog[open]')) return
      const h = handlers.current
      const pc = KEY_PC[e.code]
      if (pc !== undefined) {
        e.preventDefault()
        h.press(pc)
      } else if (e.key === 'Enter' && (!ownsEnter(e.target) || isDisabledButton(e.target))) {
        // 정답 공개 뒤의 Enter(다음 문제)는 공통 틀이 처리한다.
        // 제출하면 포커스가 "다음 문제" 버튼으로 옮겨 가므로, 기본 동작을 막아 같은 Enter가 그 버튼을 누르지 않게 한다
        if (!h.locked) {
          e.preventDefault()
          h.submit()
        }
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        h.clear()
      } else if (e.code === 'KeyZ') {
        h.arpeggio()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const marks: Partial<Record<number, KeyMark>> = {}
  if (locked && answer && grade) {
    // 맞게 고른 음 청록, 빠뜨린 음 연한 청록, 잘못 고른 음 빨강
    for (const pc of question.pcs) marks[pc] = answer.pcs.includes(pc) ? 'correct' : 'answer'
    for (const pc of answer.pcs) if (!question.pcs.includes(pc)) marks[pc] = 'wrong'
  } else {
    for (const pc of picked) marks[pc] = 'selected'
  }

  return (
    <div className={s.answer}>
      <OctaveKeyboard label={t.keyboardLabel} syllables={syllables} marks={marks} toggle={!locked} onPress={press} />
      <div className={s.answerActions}>
        {!locked ? (
          <>
            <Button
              variant="primary"
              icon="check"
              onClick={submit}
              disabled={picked.length === 0}
              aria-keyshortcuts="Enter"
              onMouseDown={(e) => e.preventDefault()}
            >
              {t.submit}
            </Button>
            <Button variant="ghost" onClick={clear} disabled={picked.length === 0} aria-keyshortcuts="Backspace" onMouseDown={(e) => e.preventDefault()}>
              {t.clear}
            </Button>
          </>
        ) : (
          <Button variant="secondary" icon="play" onClick={arpeggio} aria-keyshortcuts="Z" onMouseDown={(e) => e.preventDefault()}>
            {t.arpeggio}
          </Button>
        )}
      </div>
    </div>
  )
}

export function PolyFeedback({ question, answer, grade, difficulty }: FeedbackProps<PolyQuestion, PolyAnswer, PolyGrade>) {
  const strings = useStrings()
  const t = strings.absolutePitchPoly
  const syllables = LEVELS[difficulty].solfege ? strings.absolutePitch.solfege : null
  const list = (pcs: readonly number[]) => pcs.map((pc) => pcLabel(pc, syllables)).join(', ')
  return (
    <span>
      {grade.correct
        ? fmt(t.resultCorrect, { notes: list(question.pcs) })
        : fmt(t.resultWrong, { answer: list(question.pcs), pick: list(answer.pcs), missed: grade.missed, extra: grade.extra })}
    </span>
  )
}
