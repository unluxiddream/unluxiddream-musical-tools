import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { SegmentedControl } from '../components/ui/SegmentedControl'
import { fmt, useStrings, type Strings } from '../i18n'
import { readJSON, writeJSON } from '../lib/storage'
import { ResultBadge } from './components/ResultBadge'
import { loadRecords, type SetRecord } from './records'
import { currentStreak, formatScore, formatSeconds } from './summary'
import { creditOf, DIFFICULTIES, isPartial, SET_SIZE, type Difficulty, type Grade, type QuizDefinition } from './types'
import { isTextEntry, ownsEnter } from './keys'
import { useQuizSession, type Phase } from './useQuizSession'
import s from './QuizShell.module.css'

interface Props<Q, A, G extends Grade> {
  def: QuizDefinition<Q, A, G>
  title: string
  intro: string
  infoLine: (d: Difficulty) => ReactNode
  notices?: ReactNode
  footnotes?: ReactNode
  setup?: ReactNode
  /** 기본 다시 듣기 버튼 대신 넣을 재생 영역 (def.play가 없는 툴) */
  player?: (ctx: { question: Q; phase: Phase }) => ReactNode
  /** 문제 안내 문구 (기본: 그래프를 클릭하십시오) */
  prompt?: string
  /** 단축키 안내 (기본: 다시 듣기 Space, 다음 문제 Enter). 난이도마다 다르면 함수로 */
  shortcuts?: string | ((d: Difficulty) => string)
  /** 세트 결과 아래에 붙는 안내 */
  summaryNotes?: ReactNode
  /** 난이도 선택 위에 놓는 줄 (모드 전환 탭, 설정 메뉴 등) */
  modeBar?: ReactNode
}

function isDifficulty(v: unknown): v is Difficulty {
  return typeof v === 'number' && (DIFFICULTIES as readonly number[]).includes(v)
}

export function QuizShell<Q, A, G extends Grade>({
  def,
  title,
  intro,
  infoLine,
  notices,
  footnotes,
  setup,
  player,
  prompt,
  shortcuts,
  summaryNotes,
  modeBar,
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
  const score = grades.reduce((sum, g) => sum + creditOf(g), 0)
  const streak = currentStreak(grades)
  const inSet = phase === 'question' || phase === 'answered'

  const nextRef = useRef<HTMLButtonElement>(null)
  const answerAreaRef = useRef<HTMLDivElement>(null)
  const restartRef = useRef<HTMLButtonElement>(null)

  const changeDifficulty = (d: Difficulty) => {
    setDifficulty(d)
    writeJSON(diffKey, d)
  }

  useEffect(() => {
    const opts: FocusOptions = { preventScroll: true }
    if (phase === 'answered') nextRef.current?.focus(opts)
    if (phase === 'question') answerAreaRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus(opts)
    if (phase === 'summary') restartRef.current?.focus(opts)
  }, [phase, items.length])

  const { replay, next } = session
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
      if (isTextEntry(e.target)) return
      if (document.querySelector('dialog[open]')) return
      if (e.key === ' ' && inSet && def.play) {
        e.preventDefault()
        replay()
      } else if (e.key === 'Enter' && phase === 'answered' && !ownsEnter(e.target)) {
        e.preventDefault()
        next()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [inSet, phase, replay, next, def.play])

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
        {modeBar}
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
            <RecordsView
              toolId={def.toolId}
              difficulty={difficulty}
              formatError={def.formatError}
              errorLabel={def.errorLabel}
              passMark={def.passMark}
              partialCredit={def.partialCredit}
            />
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
                  <dd className="tnum">{formatScore(score, def.partialCredit)}</dd>
                </div>
                <div>
                  <dt>{t.streak}</dt>
                  <dd className="tnum">{streak}</dd>
                </div>
              </dl>
            </div>

            {player ? (
              <>
                {player({ question: current.question, phase })}
                {phase === 'question' && prompt && <p className={s.prompt}>{prompt}</p>}
              </>
            ) : (
              <div className={s.playRow}>
                <Button variant="secondary" icon="replay" onClick={session.replay} aria-keyshortcuts="Space">
                  {playing ? t.playing : t.replay}
                </Button>
                {phase === 'question' && <span className={s.prompt}>{prompt ?? t.answerPrompt}</span>}
              </div>
            )}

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
                  <ResultBadge correct={current.grade.correct} partial={isPartial(current.grade)} />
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
            {def.passMark !== undefined && <PassBadge passed={result.summary.correct >= def.passMark} />}
            {result.isNewBest && (
              <p className={s.newBest}>
                <Icon name="trophy" size={18} /> {t.newBest}
              </p>
            )}
            <dl className={`${s.summaryStats} ${result.summary.meanTime !== undefined ? s.summaryStats4 : ''}`}>
              <div>
                <dt>{t.accuracy}</dt>
                <dd className="tnum">{Math.round(result.summary.accuracy * 100)}%</dd>
                <span className={`${s.sub} tnum`}>
                  {formatScore(result.summary.score, def.partialCredit)} / {result.summary.total}
                </span>
              </div>
              <div>
                <dt>{def.errorLabel?.(strings) ?? t.meanError}</dt>
                <dd className="tnum">{def.formatError(result.summary.meanError, strings)}</dd>
              </div>
              <div>
                <dt>{t.streak}</dt>
                <dd className="tnum">{result.summary.bestStreak}</dd>
              </div>
              {result.summary.meanTime !== undefined && (
                <div>
                  <dt>{t.meanTime}</dt>
                  <dd className="tnum">{fmt(t.seconds, { n: formatSeconds(result.summary.meanTime) })}</dd>
                </div>
              )}
            </dl>
            <ol className={s.dots} aria-label={t.resultTitle}>
              {grades.map((g, i) => {
                const partial = isPartial(g)
                return (
                  <li key={i} className={g.correct ? s.dotOk : partial ? s.dotPartial : s.dotNo}>
                    <span className="visually-hidden">
                      {i + 1}. {g.correct ? t.correct : partial ? t.partial : t.wrong}
                    </span>
                    <Icon name={g.correct ? 'check' : partial ? 'triangle' : 'cross'} size={14} strokeWidth={3} />
                  </li>
                )
              })}
            </ol>
            {summaryNotes && <div className={s.summaryNotes}>{summaryNotes}</div>}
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

        <p className={s.shortcuts}>{(typeof shortcuts === 'function' ? shortcuts(difficulty) : shortcuts) ?? t.shortcuts}</p>
      </section>

      {footnotes && <div className={s.notices}>{footnotes}</div>}
    </div>
  )
}

function PassBadge({ passed }: { passed: boolean }) {
  const t = useStrings().quiz
  return (
    <p className={`${s.pass} ${passed ? s.passOk : s.passNo}`}>
      <Icon name={passed ? 'check' : 'cross'} size={18} strokeWidth={2.5} />
      {passed ? t.pass : t.fail}
    </p>
  )
}

function RecordsView({
  toolId,
  difficulty,
  formatError,
  errorLabel,
  passMark,
  partialCredit,
}: {
  toolId: string
  difficulty: Difficulty
  formatError: (n: number, strings: Strings) => string
  errorLabel?: (strings: Strings) => string
  passMark?: number
  partialCredit?: boolean
}) {
  const strings = useStrings()
  const t = strings.quiz
  const rec = loadRecords(toolId)[difficulty]
  const line = (r: SetRecord) => {
    const base = fmt(t.recordLine, {
      correct: partialCredit ? formatScore(r.score ?? r.correct, true) : r.correct,
      total: r.total,
      label: errorLabel?.(strings) ?? t.meanError,
      error: formatError(r.meanError, strings),
    })
    const timed = r.meanTime === undefined ? base : `${base}, ${t.meanTime} ${fmt(t.seconds, { n: formatSeconds(r.meanTime) })}`
    return passMark === undefined ? timed : `${timed}, ${r.correct >= passMark ? t.pass : t.fail}`
  }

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
