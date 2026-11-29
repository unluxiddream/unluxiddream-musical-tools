import { useEffect, useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../../../components/ui/Button'
import { Notice } from '../../../../components/ui/Notice'
import { SegmentedControl } from '../../../../components/ui/SegmentedControl'
import { fmt, useLang, useLangPath, useStrings } from '../../../../i18n'
import { updateNotation, useNotation } from '../../../../lib/notation'
import { midiOf, nameText, pitchClass, pitchText, type PitchName } from '../../../../music/pitch'
import type { Notation } from '../../chord-finder/logic/rank'
import { encodeNotes, NOTES_PARAM } from '../../chord-finder/logic/url'
import type { ScaleDef } from '../data/scales'
import { diatonicChords } from '../logic/chords'
import { degreesOf, degreeText, stepsOf } from '../logic/formula'
import { parentOf } from '../logic/relations'
import { BPM_MAX, BPM_MIN } from '../logic/settings'
import { placeScale } from '../logic/spell'
import { aliasList, fullName, stepText } from './labels'
import { ScaleStaff } from './ScaleStaff'
import type { Direction } from './useScalePlayer'
import s from '../ScaleFinderTool.module.css'

export interface PlayerState {
  playing: Direction | null
  active: number | null
  start: (midis: readonly number[], dir: Direction) => void
  stop: () => void
}

interface Props {
  scale: ScaleDef
  tonic: PitchName
  /** 철자가 정해진 구성음 (spellScale 결과) */
  names: readonly PitchName[]
  /** 찾기 모드: 입력한 음 종류. 구성음에서 따로 표시한다 */
  inputPcs?: ReadonlySet<number>
  /** 건반 자리 (찾기 모드는 입력 건반이 따로 있어서 비워 둔다) */
  keyboard?: ReactNode
  /** 제목 옆에 붙일 것 (찾기 모드의 "사전에서 열기") */
  action?: ReactNode
  player: PlayerState
  bpm: number
  repeat: boolean
  chordSize: 3 | 4
  onBpm: (v: number) => void
  onRepeat: (v: boolean) => void
  onChordSize: (v: 3 | 4) => void
  /** 선법 관계의 부모 스케일 링크 (사전 모드) */
  onOpenScale?: (scale: ScaleDef, tonic: PitchName) => void
}

export function ResultView({
  scale,
  tonic,
  names,
  inputPcs,
  keyboard,
  action,
  player,
  bpm,
  repeat,
  chordSize,
  onBpm,
  onRepeat,
  onChordSize,
  onOpenScale,
}: Props) {
  const strings = useStrings()
  const t = strings.scaleFinder
  const lang = useLang()
  const lp = useLangPath()
  const notation = useNotation()
  const placed = useMemo(() => placeScale(names), [names])
  const midis = useMemo(() => placed.map(midiOf), [placed])
  // 다른 스케일로 바뀌면 재생을 멈춘다. 배열이 새로 만들어져도 음이 같으면 멈추지 않게 값으로 비교
  const { stop } = player
  const midiKey = midis.join(',')
  useEffect(() => stop, [midiKey, stop])
  const degrees = degreesOf(scale)
  const steps = stepsOf(scale)
  const parent = parentOf(scale, tonic)
  const aliases = aliasList(scale, lang)
  const chords = useMemo(() => diatonicChords(names, chordSize, notation.notation, notation.style), [names, chordSize, notation.notation, notation.style])
  const staffLabel = fmt(t.result.staff, { notes: placed.map((p) => pitchText(p, notation.naming)).join(' ') })
  const title = fullName(tonic, scale, lang)

  return (
    <article className={s.result} aria-label={title}>
      <header className={s.resultHead}>
        <div className={s.resultTitles}>
          <h2 className={s.resultName}>
            {title}
            {lang === 'ko' && <span className={s.resultEn}>{scale.name.en}</span>}
          </h2>
          {aliases.length > 0 && <p className={s.small}>{fmt(t.result.aliases, { names: aliases.join(', ') })}</p>}
          {parent && (
            <p className={s.parent}>
              {onOpenScale ? (
                <button type="button" className={s.inlineLink} onClick={() => onOpenScale(parent.scale, parent.tonic)}>
                  {fmt(t.result.parent, { name: fullName(parent.tonic, parent.scale, lang), n: parent.degree })}
                </button>
              ) : (
                fmt(t.result.parent, { name: fullName(parent.tonic, parent.scale, lang), n: parent.degree })
              )}
            </p>
          )}
        </div>
        {action}
      </header>

      {scale.noticeKey && <Notice tone="info">{t.notices[scale.noticeKey]}</Notice>}

      <div className={s.degreeTable} role="table" aria-label={`${t.result.notes}, ${t.result.formula}, ${t.result.steps}`}>
        {/* 마지막 칸은 옥타브 위 으뜸음. 간격이 두 음 사이에 오도록 한다 */}
        <div className={s.degreeRow} role="row">
          <span className={s.degreeHead} role="rowheader">
            {t.result.notes}
          </span>
          <div className={s.degreeCells} style={{ ['--n' as string]: names.length + 1 }}>
            {[...names, names[0]].map((n, i) => {
              const octave = i === names.length
              const isInput = inputPcs?.has(pitchClass(n))
              return (
                <span
                  key={i}
                  role="cell"
                  className={`${s.noteCell} ${i === 0 || octave ? s.noteTonic : ''} ${isInput ? s.noteInput : ''} ${octave ? s.noteOctave : ''} ${player.active === i ? s.notePlaying : ''}`}
                >
                  {nameText(n)}
                </span>
              )
            })}
          </div>
        </div>
        <div className={s.degreeRow} role="row">
          <span className={s.degreeHead} role="rowheader">
            {t.result.formula}
          </span>
          <div className={s.degreeCells} style={{ ['--n' as string]: names.length + 1 }}>
            {degrees.map((d, i) => (
              <span key={i} role="cell" className={s.degreeCell}>
                {degreeText(d)}
              </span>
            ))}
            <span role="cell" className={`${s.degreeCell} ${s.degreeOctave}`}>
              1
            </span>
          </div>
        </div>
        <div className={s.degreeRow} role="row">
          <span className={s.degreeHead} role="rowheader">
            {t.result.steps}
          </span>
          <div className={`${s.degreeCells} ${s.stepCells}`} style={{ ['--n' as string]: names.length }}>
            {steps.map((v, i) => (
              <span key={i} role="cell" className={`${s.stepCell} ${v >= 3 ? s.stepWide : ''}`}>
                {stepText(v, t.step)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <ScaleStaff notes={placed} active={player.active} label={staffLabel} />

      {keyboard}

      <section className={s.player} aria-label={t.play.label}>
        <div className={s.playButtons}>
          {(['up', 'down', 'updown'] as const).map((dir) => (
            <Button
              key={dir}
              variant={player.playing === dir ? 'primary' : 'secondary'}
              icon={player.playing === dir ? 'stop' : 'play'}
              onClick={() => (player.playing === dir ? player.stop() : player.start(midis, dir))}
              aria-pressed={player.playing === dir}
            >
              {player.playing === dir ? t.play.stop : t.play[dir]}
            </Button>
          ))}
        </div>
        <div className={s.playOptions}>
          <label className={s.tempo}>
            <span className={s.fieldLabel}>{t.play.tempo}</span>
            <span className={s.tempoRow}>
              <button type="button" className={s.stepBtn} aria-label={t.play.tempoDown} onClick={() => onBpm(Math.max(BPM_MIN, bpm - 5))} disabled={bpm <= BPM_MIN}>
                −
              </button>
              <input
                className={s.tempoRange}
                type="range"
                min={BPM_MIN}
                max={BPM_MAX}
                step={1}
                value={bpm}
                onChange={(e) => onBpm(Number(e.target.value))}
                aria-valuetext={`${bpm} BPM`}
              />
              <button type="button" className={s.stepBtn} aria-label={t.play.tempoUp} onClick={() => onBpm(Math.min(BPM_MAX, bpm + 5))} disabled={bpm >= BPM_MAX}>
                +
              </button>
              <output className={s.tempoValue}>{bpm}</output>
            </span>
          </label>
          <label className={s.check}>
            <input type="checkbox" checked={repeat} onChange={(e) => onRepeat(e.target.checked)} />
            {t.play.repeat}
          </label>
        </div>
        <p className={s.small}>{t.play.hint}</p>
      </section>

      <section className={s.chords} aria-label={t.chords.title}>
        <div className={s.chordsHead}>
          <h3 className={s.sectionTitle}>{t.chords.title}</h3>
          {names.length === 7 && (
            <div className={s.chordsControls}>
              <SegmentedControl<3 | 4>
                label={t.chords.size}
                value={chordSize}
                onChange={onChordSize}
                options={[
                  { value: 3, label: t.chords.triad },
                  { value: 4, label: t.chords.seventh },
                ]}
              />
              <SegmentedControl<Notation>
                label={t.chords.notation}
                value={notation.notation}
                onChange={(v) => updateNotation({ notation: v })}
                options={[
                  { value: 'classical', label: strings.chordFinder.key.classical },
                  { value: 'jazz', label: strings.chordFinder.key.jazz },
                ]}
              />
            </div>
          )}
        </div>
        {names.length !== 7 ? (
          <p className={s.small}>{t.chords.onlySeven}</p>
        ) : (
          <>
            <ol className={s.chordList}>
              {chords.map((c) => (
                <li key={c.degree}>
                  <Link
                    className={`${s.chord} ${c.regular ? '' : s.chordIrregular}`}
                    to={`${lp('/tools/chord-finder')}?${NOTES_PARAM}=${encodeNotes(c.notes)}`}
                    aria-label={fmt(t.chords.open, { name: `${c.roman} ${c.name}` })}
                  >
                    <span className={s.chordRoman}>{c.roman}</span>
                    <span className={s.chordName}>{c.name}</span>
                  </Link>
                </li>
              ))}
            </ol>
            <p className={s.small}>
              {t.chords.hint}
              {chords.some((c) => !c.regular) && ` ${t.chords.irregular}`}
            </p>
          </>
        )}
      </section>
    </article>
  )
}
