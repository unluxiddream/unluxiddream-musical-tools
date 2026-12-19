import { useContext, useEffect, useRef, useState } from 'react'
import { Button } from '../../../../components/ui/Button'
import { fmt, useStrings, type Strings } from '../../../../i18n'
import { useNotation } from '../../../../lib/notation'
import { nameText } from '../../../../music/pitch'
import { isTextEntry, ownsEnter } from '../../../../quiz/keys'
import type { AnswerInputProps, FeedbackProps } from '../../../../quiz/types'
import { majWord, suffix, type NameStyle } from '../../../tools/chord-finder/logic/naming'
import { ITEMS, itemOf, visibleGroups, type Mode } from '../logic/items'
import { rootName, spellItem, type IcAnswer, type IcGrade, type IcQuestion } from '../logic/questions'
import { IcContext } from './context'
import s from '../IntervalChordTool.module.css'

/** 답 버튼 이름. 코드는 근음 없이 종류만 (장3화음은 메이저 표기 설정을 따른다) */
function itemLabel(mode: Mode, id: string, t: Strings['intervalChord'], style: NameStyle): string {
  if (mode === 'interval') return t.intervals[Number(id) - 1]
  return id === 'maj' ? majWord(style) : suffix(id, style)
}

/** 근음을 붙인 코드 이름 (장3화음은 근음만) */
function chordName(q: IcQuestion, style: NameStyle): string {
  return `${nameText(rootName(q.root))}${suffix(q.answer, style)}`
}

/** "트라이톤 (=증4도=감5도)" → 두 줄로 */
function splitLabel(label: string): [string, string | null] {
  const i = label.indexOf(' (')
  return i < 0 ? [label, null] : [label.slice(0, i), label.slice(i + 1)]
}

/** 정답 공개 뒤 포커스가 남아 있던 "다음 문제" 버튼은 문제 중에 꺼진다. 그 상태의 Enter는 제출로 받는다 */
const isDisabledButton = (el: EventTarget | null) => el instanceof HTMLButtonElement && el.disabled

/** 설정 메뉴 안에서는 답 단축키를 받지 않는다 */
const inNoShortcuts = (el: EventTarget | null) => el instanceof Element && !!el.closest('[data-no-shortcuts]')

/** 물리 키(code) → 답. 한글 입력 상태에서도 되도록 code로 본다 */
const CODE_TO_ID: Record<Mode, Map<string, string>> = {
  interval: new Map(ITEMS.interval.map((it) => [it.code, it.id])),
  chord: new Map(ITEMS.chord.map((it) => [it.code, it.id])),
}

/** 처음 들려준 때부터 지금까지 (ms). 소리가 아직 안 났으면 0 */
function elapsedSince(onset: number | null): number {
  return onset === null ? 0 : Math.max(0, performance.now() - onset)
}

type Mark = 'selected' | 'correct' | 'answer' | 'wrong'

/**
 * 답 입력: 버튼 목록 (그 난이도에서 나오는 답만).
 * 키를 누르면 고르기만 하고 Enter로 제출, 마우스로 누르면 바로 제출.
 * 정답 공개 뒤에는 누른 답을 같은 근음으로 들려준다.
 */
export function IcAnswerInput({ question, difficulty, answer, grade, locked, onSubmit }: AnswerInputProps<IcQuestion, IcAnswer, IcGrade>) {
  const t = useStrings().intervalChord
  const { style } = useNotation()
  const api = useContext(IcContext)
  const mode = question.mode
  const groups = visibleGroups(mode, difficulty)

  // 선택은 문제마다 새로 시작한다
  const [sel, setSel] = useState<{ qid: number; id: string | null }>({
    qid: question.id,
    id: null,
  })
  const picked = sel.qid === question.id ? sel.id : null

  const submitId = (id: string) => {
    if (locked) return
    const onset = api?.onsetOf(question.id) ?? null
    onSubmit({ id, time: elapsedSince(onset) })
  }
  const submit = () => {
    if (picked !== null) submitId(picked)
  }
  const clear = () => setSel({ qid: question.id, id: null })
  /** 키보드: 고르기만 / 정답 공개 뒤: 듣기 */
  const pressKey = (id: string) => {
    if (!locked) setSel({ qid: question.id, id })
    else api?.playItem(question, id)
  }
  /** 마우스: 바로 제출 / 정답 공개 뒤: 듣기 */
  const click = (id: string) => {
    if (!locked) submitId(id)
    else api?.playItem(question, id)
  }

  // 최신 함수를 ref로 잡아 두고, 리스너는 한 번만 단다
  const handlers = useRef({ pressKey, submit, clear, locked, mode, groups })
  useEffect(() => {
    handlers.current = { pressKey, submit, clear, locked, mode, groups }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTextEntry(e.target) || inNoShortcuts(e.target)) return
      if (document.querySelector('dialog[open]')) return
      const h = handlers.current
      const id = CODE_TO_ID[h.mode].get(e.code)
      // 화면에 없는 답의 키는 받지 않는다
      if (id !== undefined && h.groups.some((g) => g.items.some((it) => it.id === id))) {
        e.preventDefault()
        h.pressKey(id)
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
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const markOf = (id: string): Mark | null => {
    if (locked && answer && grade) {
      if (id === question.answer) return grade.correct ? 'correct' : 'answer'
      if (id === answer.id) return 'wrong'
      return null
    }
    return id === picked ? 'selected' : null
  }
  const MARK_CLASS: Record<Mark, string> = {
    selected: s.selected,
    correct: s.correct,
    answer: s.answerMark,
    wrong: s.wrong,
  }

  return (
    <div className={s.answer}>
      <div className={s.groups} role="group" aria-label={t.answersLabel[mode]}>
        {groups.map((g) => (
          <fieldset key={g.id} className={s.group}>
            <legend className={s.groupLabel}>{t.groups[g.id as keyof typeof t.groups]}</legend>
            <div className={`${s.grid} ${mode === 'interval' ? s.gridInterval : s.gridChord}`}>
              {g.items.map((it) => {
                const [main, sub] = splitLabel(itemLabel(mode, it.id, t, style))
                const mark = markOf(it.id)
                return (
                  <button
                    key={it.id}
                    type="button"
                    className={`${s.item} ${mark ? MARK_CLASS[mark] : ''}`}
                    aria-keyshortcuts={it.key}
                    aria-pressed={!locked ? it.id === picked : undefined}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => click(it.id)}
                  >
                    <span className={s.itemMain}>{main}</span>
                    {sub && <span className={s.itemSub}>{sub}</span>}
                    <span className={s.itemKey} aria-hidden="true">
                      {it.key}
                    </span>
                  </button>
                )
              })}
            </div>
          </fieldset>
        ))}
      </div>
      <div className={s.answerActions}>
        {!locked ? (
          <>
            <Button
              variant="primary"
              icon="check"
              onClick={submit}
              disabled={picked === null}
              aria-keyshortcuts="Enter"
              onMouseDown={(e) => e.preventDefault()}
            >
              {t.submit}
            </Button>
            <Button variant="ghost" onClick={clear} disabled={picked === null} aria-keyshortcuts="Backspace" onMouseDown={(e) => e.preventDefault()}>
              {t.clear}
            </Button>
          </>
        ) : (
          answer &&
          grade &&
          !grade.correct && (
            <>
              <Button variant="secondary" icon="play" onClick={() => api?.playItem(question, answer.id)} onMouseDown={(e) => e.preventDefault()}>
                {t.hearPick}
              </Button>
              <Button variant="secondary" icon="play" onClick={() => api?.playItem(question, question.answer)} onMouseDown={(e) => e.preventDefault()}>
                {t.hearAnswer}
              </Button>
            </>
          )
        )}
      </div>
    </div>
  )
}

export function IcFeedback({ question, answer, grade }: FeedbackProps<IcQuestion, IcAnswer, IcGrade>) {
  const t = useStrings().intervalChord
  const { style } = useNotation()
  const mode = question.mode
  const root = rootName(question.root)
  const notes = spellItem(root, itemOf(mode, question.answer)).map(nameText).join(' ')
  const label = itemLabel(mode, question.answer, t, style)
  const answerText = mode === 'chord' ? `${label} (${chordName(question, style)})` : label
  const vars = { answer: answerText, root: nameText(root), notes }
  return (
    <span>
      {grade.correct
        ? fmt(t.resultCorrect, vars)
        : fmt(t.resultWrong, {
            ...vars,
            pick: itemLabel(mode, answer.id, t, style),
          })}
    </span>
  )
}
