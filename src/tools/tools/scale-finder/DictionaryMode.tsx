import { useEffect, useId, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { fmt, useLang, useStrings } from '../../../i18n'
import { midiOf, pitchClass, type PitchName } from '../../../music/pitch'
import { ResultView, type PlayerState } from './components/ResultView'
import { KeyboardDock } from './components/Keyboard'
import { aliasList, fullName, scaleName } from './components/labels'
import { piano } from './components/useScalePlayer'
import { SCALE_BY_ID, SCALE_GROUPS, SCALES, type ScaleDef } from './data/scales'
import { relatedScales } from './logic/relations'
import { searchScales } from './logic/search'
import type { ScaleFinderSettings } from './logic/settings'
import { placeScale, spellScale } from './logic/spell'
import { tonicFromId, tonicId, tonicLabel, TONIC_IDS, type TonicId } from './logic/tonics'
import { parseDictionaryParams } from './logic/url'
import s from './ScaleFinderTool.module.css'

const SEARCH_MAX = 8

export function DictionaryMode({
  settings,
  patch,
  player,
  keySound,
  showKeyboard,
}: {
  showKeyboard: boolean
  settings: ScaleFinderSettings
  patch: (p: Partial<ScaleFinderSettings>) => void
  player: PlayerState
  keySound: boolean
}) {
  const strings = useStrings()
  const t = strings.scaleFinder
  const lang = useLang()
  const tonicSelId = useId()
  const scaleSelId = useId()
  const searchId = useId()
  const [params, setParams] = useSearchParams()
  const fromUrl = parseDictionaryParams(params)
  const tid: TonicId = fromUrl.tonic ?? settings.dictTonic
  const scaleId = fromUrl.scaleId ?? settings.scaleId
  const scale = SCALE_BY_ID.get(scaleId)!
  const tonic = useMemo(() => tonicFromId(tid)!, [tid])
  const [query, setQuery] = useState('')

  // 주소에서 연 스케일도 "마지막으로 본 스케일"로 저장
  useEffect(() => {
    if (tid !== settings.dictTonic || scaleId !== settings.scaleId) patch({ dictTonic: tid, scaleId })
  }, [tid, scaleId, settings.dictTonic, settings.scaleId, patch])

  const go = (next: { tonic?: TonicId; scale?: string }, push = false) => {
    const p = new URLSearchParams(params)
    p.set('tonic', next.tonic ?? tid)
    p.set('scale', next.scale ?? scaleId)
    setParams(p, { replace: !push })
  }

  const openScale = (sc: ScaleDef, tn: PitchName) => {
    const id = tonicId(tn)
    // 17개 철자 밖(E♯ 등)이면 같은 음높이의 기본 철자로
    go({ scale: sc.id, tonic: id ?? TONIC_IDS.find((x) => pitchClass(tonicFromId(x)!) === pitchClass(tn))! }, true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const names = useMemo(() => spellScale(scale, tonic), [scale, tonic])
  const placed = useMemo(() => placeScale(names).map(midiOf), [names])
  const related = useMemo(() => relatedScales(scale, tonic), [scale, tonic])
  const found = useMemo(() => searchScales(query).slice(0, SEARCH_MAX), [query])
  const pcs = useMemo(() => new Set(names.map(pitchClass)), [names])
  const active = useMemo(() => new Set(player.active !== null && placed[player.active] !== undefined ? [placed[player.active]] : []), [player.active, placed])

  return (
    <div className={s.mode}>
      <div className={s.controls}>
        <div className={s.field}>
          <label htmlFor={tonicSelId} className={s.fieldLabel}>
            {t.dictionary.tonic}
          </label>
          <select id={tonicSelId} className={s.select} value={tid} onChange={(e) => go({ tonic: e.target.value as TonicId })}>
            {TONIC_IDS.map((id) => (
              <option key={id} value={id}>
                {tonicLabel(id)}
              </option>
            ))}
          </select>
        </div>
        <div className={`${s.field} ${s.grow}`}>
          <label htmlFor={scaleSelId} className={s.fieldLabel}>
            {t.dictionary.scale}
          </label>
          <select id={scaleSelId} className={s.select} value={scaleId} onChange={(e) => go({ scale: e.target.value })}>
            {SCALE_GROUPS.map((g) => (
              <optgroup key={g} label={t.groups[g]}>
                {SCALES.filter((sc) => sc.group === g).map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {scaleName(sc, lang)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div className={`${s.field} ${s.searchField}`}>
          <label htmlFor={searchId} className={s.fieldLabel}>
            {t.dictionary.search}
          </label>
          <input
            id={searchId}
            className={s.search}
            type="search"
            autoComplete="off"
            spellCheck={false}
            placeholder={t.dictionary.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      {query.trim() !== '' && (
        <div className={s.searchResults} aria-live="polite">
          {found.length === 0 ? (
            <p className={s.small}>{t.dictionary.searchEmpty}</p>
          ) : (
            <ul className={s.chipList}>
              {found.map((sc) => (
                <li key={sc.id}>
                  <button
                    type="button"
                    className={s.chip}
                    aria-pressed={sc.id === scaleId}
                    onClick={() => {
                      go({ scale: sc.id }, true)
                      setQuery('')
                    }}
                  >
                    <span className={s.chipName}>{scaleName(sc, lang)}</span>
                    <span className={s.chipExtra}>{lang === 'ko' ? sc.name.en : aliasList(sc, lang)[0] ?? ''}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ResultView
        scale={scale}
        tonic={tonic}
        names={names}
        player={player}
        bpm={settings.bpm}
        repeat={settings.repeat}
        chordSize={settings.chordSize}
        onBpm={(bpm) => patch({ bpm })}
        onRepeat={(repeat) => patch({ repeat })}
        onChordSize={(chordSize) => patch({ chordSize })}
        onOpenScale={openScale}
      />

      <section className={s.results} aria-label={t.dictionary.related}>
        <h2 className={s.sectionTitle}>{t.dictionary.related}</h2>
        {related.length === 0 ? (
          <p className={s.small}>{t.dictionary.relatedNone}</p>
        ) : (
          <ul className={s.chipList}>
            {related.map((r) => {
              const tag = r.sameFormula ? t.dictionary.sameFormula : r.modeDegree !== null ? fmt(t.dictionary.modeN, { n: r.modeDegree }) : t.dictionary.sameNotes
              const name = fullName(r.tonic, r.scale, lang)
              return (
                <li key={`${r.scale.id}:${pitchClass(r.tonic)}`}>
                  <button type="button" className={s.chip} onClick={() => openScale(r.scale, r.tonic)} aria-label={fmt(t.dictionary.open, { name: `${name} (${tag})` })}>
                    <span className={s.chipName}>{name}</span>
                    <span className={s.chipExtra}>{tag}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {showKeyboard && (
          <KeyboardDock
            accumulated={EMPTY}
            onToggle={(m) => {
              if (keySound) piano.play([m], 1.2)
            }}
            marks={{ input: pcs, scale: EMPTY, tonic: pitchClass(tonic) }}
            active={active}
            legend={[
              { kind: 'input', label: t.result.legend.scaleNotes },
              { kind: 'tonic', label: t.result.legend.tonic },
              { kind: 'playing', label: t.result.legend.playing },
            ]}
          />
      )}
    </div>
  )
}

const EMPTY: ReadonlySet<number> = new Set()
