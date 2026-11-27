import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { fmt, useStrings, type Strings } from '../i18n'
import { readJSON, writeJSON } from '../lib/storage'
import { ResultBadge } from './components/ResultBadge'
import { loadRecords, type SetRecord } from './records'
import { currentStreak } from './summary'
import { DIFFICULTIES, SET_SIZE, type Difficulty, type Grade, type QuizDefinition } from './types'
import { useQuizSession } from './useQuizSession'
import s from './QuizShell.module.css'

interface Props<Q, A, G extends Grade> {
  def: QuizDefinition<Q, A, G>
  title: string
  intro: string
  /** 난이도별 출제·인정 범위 설명 */
  infoLine: (d: Difficulty) => ReactNode
  /** 패널 위에 보이는 주의 문구 (소리를 내기 전에 읽어야 하는 것) */
  notices?: ReactNode
  /** 패널 아래에 보이는 참고 안내 */
  footnotes?: ReactNode
  /** 세트 시작 전에만 보이는 준비 영역 (헤드폰 확인, 소스 선택 등) */
  setup?: ReactNode
}


function isDifficulty(v: unknown): v is Difficulty {
  return typeof v === 'number' && (DIFFICULTIES as readonly number[]).includes(v)
}

/** 키 입력이 글자 입력란에서 일어났는지 */
function isTextEntry(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  if (el.isContentEditable) return true
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true
  if (el instanceof HTMLInputElement) return !['button', 'checkbox', 'radio', 'range'].includes(el.type)
  return false
}

/** Enter를 눌렀을 때 그 요소 자체의 동작(버튼 누르기 등)을 우선해야 하는지 */
function ownsEnter(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  return !!el.closest('button, a, [role="radio"], [data-owns-enter="true"]')
}

export function QuizShell<Q, A, G extends Grade>({
  def,
  title,
  intro,
  infoLine,
  notices,
  footnotes,
  setup,
}: Props<Q, A, G>) {
  const strings = useStrings()
  const t = strings.quiz
  const levelOptions = DIFFICULTIES.map((d) => ({ value: d, label: t.levels[d] }))
  const diffKey = `quiz:${def.toolId}:difficulty`
  const [difficulty, setDifficulty] = useState<Difficulty>(() => {
    const v = readJSON<unknown>(diffKey, 1)
    return isDifficulty(v) ? v : 1
  })
  const session = useQuizSession(def, difficulty)
  const { phase, items, playing, result } = session

  const current = items[items.length - 1]
  const grades = items.map((it) => it.grade).filter((g): g is G => g !== null)
  const score = grades.filter((g) => g.correct).length
  const streak = currentStreak(grades)
  const inSet = phase === 'question' || phase === 'answered'

  const nextRef = useRef<HTMLButtonElement>(null)
  const answerAreaRef = useRef<HTMLDivElement>(null)
  const restartRef = useRef<HTMLButtonElement>(null)

  const changeDifficulty = (d: Difficulty) => {
    setDifficulty(d)
    writeJSON(diffKey, d)
  }

  // 포커스 이동: 제출 후엔 "다음" 버튼, 새 문제엔 답 입력, 결과엔 "다시" 버튼으로
  useEffect(() => {
    // preventScroll: 포커스를 옮겨도 화면은 움직이지 않게 한다.
    // (기본 focus()는 그 요소가 화면 밖이면 페이지를 그 위치까지 스크롤한다.
    //  답을 클릭하는 순간 화면 아래의 "다음 문제" 버튼으로 페이지가 튀던 원인)
    const opts: FocusOptions = { preventScroll: true }
    if (phase === 'answered') nextRef.current?.focus(opts)
    if (phase === 'question') answerAreaRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus(opts)
    if (phase === 'summary') restartRef.current?.focus(opts)
  }, [phase, items.length])

  // 단축키: Space = 다시 듣기, Enter = 다음 문제
  const { replay, next } = session
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
      if (isTextEntry(e.target)) return
      if (document.querySelector('dialog[open]')) return
      if (e.key === ' ' && inSet) {
        e.preventDefault()
        replay()
      } else if (e.key === 'Enter' && phase === 'answered' && !ownsEnter(e.target)) {
        e.preventDefault()
        next()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [inSet, phase, replay, next])

  const AnswerInput = def.AnswerInput
  const Feedback = def.Feedback

  return (
    <div className={s.page}>
      <header className={s.head}>
        <h1 className={s.title}>{title}</h1>
        <p className={s.intro}>{intro}</p>
      </header>

      {notices && <div className={s.notices}>{notices}</div>}

      <section className={s.panel} aria-label={title}>
        <div className={s.controls}>
          <div className={s.diff}>
            <span className={s.label} aria-hidden="true">
              {t.difficulty}
            </span>
            <SegmentedControl
              label={t.difficulty}
              options={levelOptions}
              value={difficulty}
              onChange={changeDifficulty}
              disabled={inSet}
              disabledHint={t.changeLocked}
            />
          </div>
          <p className={`${s.info} tnum`}>{infoLine(difficulty)}</p>
        </div>

        {phase === 'idle' && (
          <div className={s.idle}>
            {setup && <div className={s.setup}>{setup}</div>}
            <RecordsView toolId={def.toolId} difficulty={difficulty} formatError={def.formatError} />
            <div className={s.startRow}>
              <Button variant="primary" size="lg" icon="play" onClick={session.start}>
                {t.start}
              </Button>
            </div>
          </div>
        )}

        {inSet && current && (
          <div className={s.session}>
            <div className={s.status}>
              <div className={s.progressWrap}>
                <span className={`${s.statusText} tnum`}>
                  {t.question} {fmt(t.progress, { current: items.length, total: SET_SIZE })}
                </span>
                <div
                  className={s.progress}
                  role="progressbar"
                  aria-label={t.question}
                  aria-valuemin={0}
                  aria-valuemax={SET_SIZE}
                  aria-valuenow={grades.length}
                >
                  <div className={s.progressFill} style={{ width: `${(grades.length / SET_SIZE) * 100}%` }} />
                </div>
              </div>
              <dl className={s.stats}>
                <div>
                  <dt>{t.score}</dt>
                  <dd className="tnum">{score}</dd>
                </div>
                <div>
                  <dt>{t.streak}</dt>
                  <dd className="tnum">{streak}</dd>
                </div>
              </dl>
            </div>

            <div className={s.playRow}>
              <Button variant="secondary" icon="replay" onClick={session.replay} aria-keyshortcuts="Space">
                {playing ? t.playing : t.replay}
              </Button>
              {phase === 'question' && <span className={s.prompt}>{t.answerPrompt}</span>}
            </div>

            <div ref={answerAreaRef} className={s.answer}>
              <AnswerInput
                question={current.question}
                difficulty={difficulty}
                answer={current.answer}
                grade={current.grade}
                locked={phase !== 'question'}
                onSubmit={session.submit}
              />
            </div>

            <div className={s.feedback} aria-live="polite">
              {phase === 'answered' && current.grade && current.answer !== null && (
                <>
                  <ResultBadge correct={current.grade.correct} />
                  <div className={`${s.feedbackDetail} tnum`}>
                    <Feedback
                      question={current.question}
                      answer={current.answer}
                      grade={current.grade}
                      difficulty={difficulty}
                    />
                  </div>
                </>
              )}
            </div>

            <div className={s.actions}>
              <Button variant="ghost" onClick={session.quit}>
                {t.quit}
              </Button>
              <Button
                ref={nextRef}
                variant="primary"
                icon="arrowRight"
                onClick={session.next}
                disabled={phase !== 'answered'}
                aria-keyshortcuts="Enter"
              >
                {items.length >= SET_SIZE ? t.finish : t.next}
              </Button>
            </div>
          </div>
        )}

        {phase === 'summary' && result && (
          <div className={s.summary}>
            <h2 className={s.summaryTitle}>
              <span>
                {t.resultTitle}
                <span className={s.summaryLevel}>, {t.levels[difficulty]}</span>
              </span>
            </h2>
            {result.isNewBest && (
              <p className={s.newBest}>
                <Icon name="trophy" size={18} /> {t.newBest}
              </p>
            )}
            <dl className={s.summaryStats}>
              <div>
                <dt>{t.accuracy}</dt>
                <dd className="tnum">{Math.round(result.summary.accuracy * 100)}%</dd>
                <span className={`${s.sub} tnum`}>
                  {result.summary.correct} / {result.summary.total}
                </span>
              </div>
              <div>
                <dt>{t.meanError}</dt>
                <dd className="tnum">{def.formatError(result.summary.meanError, strings)}</dd>
              </div>
              <div>
                <dt>{t.streak}</dt>
                <dd className="tnum">{result.summary.bestStreak}</dd>
              </div>
            </dl>
            <ol className={s.dots} aria-label={t.resultTitle}>
              {grades.map((g, i) => (
                <li key={i} className={g.correct ? s.dotOk : s.dotNo}>
                  <span className="visually-hidden">
                    {i + 1}. {g.correct ? t.correct : t.wrong}
                  </span>
                  <Icon name={g.correct ? 'check' : 'cross'} size={14} strokeWidth={3} />
                </li>
              ))}
            </ol>
            <div className={s.actions}>
              <Button variant="ghost" onClick={session.quit}>
                {t.changeDifficulty}
              </Button>
              <Button ref={restartRef} variant="primary" icon="replay" onClick={session.start}>
                {t.restart}
              </Button>
            </div>
          </div>
        )}

        <p className={s.shortcuts}>{t.shortcuts}</p>
      </section>

      {footnotes && <div className={s.notices}>{footnotes}</div>}
    </div>
  )
}

function RecordsView({
  toolId,
  difficulty,
  formatError,
}: {
  toolId: string
  difficulty: Difficulty
  formatError: (n: number, strings: Strings) => string
}) {
  const strings = useStrings()
  const t = strings.quiz
  const rec = loadRecords(toolId)[difficulty]
  const line = (r: SetRecord) =>
    fmt(t.recordLine, { correct: r.correct, total: r.total, error: formatError(r.meanError, strings) })

  return (
    <div className={s.records}>
      <h2 className={s.recordsTitle}>{fmt(t.recordsHeading, { level: t.levels[difficulty] })}</h2>
      {!rec || rec.recent.length === 0 ? (
        <p className={s.muted}>{t.noRecord}</p>
      ) : (
        <dl className={s.recordList}>
          <div>
            <dt>{t.best}</dt>
            <dd className="tnum">{rec.best ? line(rec.best) : '—'}</dd>
          </div>
          <div>
            <dt>{t.recent}</dt>
            <dd>
              <ul className={`${s.recentList} tnum`}>
                {rec.recent.slice(0, 5).map((r) => (
                  <li key={r.date}>{line(r)}</li>
                ))}
              </ul>
            </dd>
          </div>
        </dl>
      )}
    </div>
  )
}
