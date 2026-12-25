import { useEffect, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { SegmentedControl } from '../../../components/ui/SegmentedControl'
import { Toast } from '../../../components/ui/Toast'
import { useToast } from '../../../components/ui/useToast'
import { fmt, useStrings } from '../../../i18n'
import { copyText } from '../../../lib/clipboard'
import { readJSON, writeJSON } from '../../../lib/storage'
import { HitList, type RowStatus } from './components/HitList'
import { Check, NumberField, Section } from './components/Parts'
import { Timeline, type TimelineHit } from './components/Timeline'
import { usePreview } from './components/usePreview'
import { useTempoSearch } from './components/useTempoSearch'
import {
  barPosition,
  barSeconds,
  BPM_LIMIT_MAX,
  BPM_LIMIT_MIN,
  evaluate,
  formatBarPos,
  GRIDS,
  type Evaluation,
  type HitInput,
  type SearchParams,
} from './logic/search'
import {
  DENOMINATORS,
  NUMERATORS,
  sanitizeSettings,
  TOL_LIMIT,
  TOL_UNITS,
  toDelimited,
  type HitPointSettings,
  type TolUnit,
} from './logic/settings'
import { FRAME_RATES, formatTime, getFrameRate, parseTime, TIME_FORMATS, type FrameRate, type TimeFormat } from './logic/timecode'
import s from './HitPointTool.module.css'

const SETTINGS_KEY = 'hit-point:settings'

const MINUS = '\u2212'
const signed = (v: number, digits: number) => {
  const r = Number(v.toFixed(digits))
  const text = Math.abs(r).toFixed(digits)
  return r > 0 ? `+${text}` : r < 0 ? `${MINUS}${text}` : text
}
const trimNum = (v: number, digits: number) => String(Number(v.toFixed(digits)))

const fpsLabel = (f: FrameRate & { id: string }) => {
  const base = f.id.replace('df', '')
  const sameBase = FRAME_RATES.filter((x) => x.id.replace('df', '') === base).length > 1
  return `${base} fps${f.drop ? ' DF' : sameBase ? ' NDF' : ''}`
}

interface ParsedRow {
  status: RowStatus
  /** 음악 시작점 기준 초 (status가 ok일 때) */
  t: number
}

export default function HitPointTool() {
  const strings = useStrings()
  const t = strings.hitPoint
  const [settings, setSettings] = useState<HitPointSettings>(() => sanitizeSettings(readJSON(SETTINGS_KEY, null)))
  const { toast, show: showToast, clear: clearToast } = useToast()

  useEffect(() => {
    writeJSON(SETTINGS_KEY, settings)
  }, [settings])

  const patch = (p: Partial<HitPointSettings>) => setSettings((prev) => ({ ...prev, ...p }))

  const { format, hits: rows, tolUnit, meter } = settings
  const fr = getFrameRate(settings.fps)
  const startSec = parseTime(settings.startText, format, fr)

  const parsed: ParsedRow[] = rows.map((r) => {
    if (!r.text.trim()) return { status: 'empty', t: 0 }
    const abs = parseTime(r.text, format, fr)
    if (abs === null) return { status: 'invalid', t: 0 }
    if (startSec === null) return { status: 'ok', t: abs }
    const rel = abs - startSec
    return rel < -1e-9 ? { status: 'before', t: rel } : { status: 'ok', t: rel }
  })
  const valid = rows.flatMap((r, i) => (parsed[i].status === 'ok' ? [{ n: i + 1, row: r, t: parsed[i].t }] : []))
  const hitInputs: HitInput[] = valid.map((v) => ({ t: v.t, must: v.row.must }))
  const anyMust = hitInputs.some((h) => h.must)

  const tolSec = tolUnit === 'frames' ? settings.tolValue / fr.rate : settings.tolValue / 1000
  const toFrames = (sec: number) => sec * fr.rate

  const params: SearchParams | null =
    startSec !== null && hitInputs.length
      ? {
          hits: hitInputs,
          bpmMin: settings.bpmMin,
          bpmMax: settings.bpmMax,
          integerOnly: settings.integerOnly,
          grid: settings.grid,
          tol: tolSec,
          searchOffset: settings.searchOffset,
        }
      : null
  const search = useTempoSearch(params)

  // 형식을 바꾸면 읽을 수 있는 시간은 새 형식으로 옮겨 적는다
  const changeFormat = (next: TimeFormat) => {
    if (next === format) return
    const conv = (text: string) => {
      const v = parseTime(text, format, fr)
      return v === null ? text : formatTime(v, next, fr)
    }
    patch({ format: next, startText: conv(settings.startText), hits: rows.map((r) => ({ ...r, text: conv(r.text) })) })
  }

  const changeTolUnit = (next: TolUnit) => {
    if (next === tolUnit) return
    const lim = TOL_LIMIT[next]
    const v = next === 'ms' ? (settings.tolValue / fr.rate) * 1000 : (settings.tolValue / 1000) * fr.rate
    patch({ tolUnit: next, tolValue: Math.min(lim.max, Math.max(lim.min, Number(v.toFixed(1)))) })
  }

  const sortRows = () => {
    const key = (i: number) => (parsed[i].status === 'empty' || parsed[i].status === 'invalid' ? Infinity : parsed[i].t)
    const order = rows.map((_, i) => i).sort((a, b) => key(a) - key(b) || a - b)
    patch({ hits: order.map((i) => rows[i]) })
  }

  const pick = (e: Evaluation) => patch({ bpm: e.bpm, offsetMs: e.offset * 1000 })

  // 선택한 템포
  const bpm = settings.bpm
  const offset = settings.offsetMs / 1000
  const detail = bpm === null ? null : evaluate(hitInputs, bpm, offset, settings.grid, tolSec)

  const previewInput = bpm === null || !valid.length ? null : { bpm, offset, meter, hits: valid.map((v) => v.t) }
  const preview = usePreview(previewInput)
  const barSec = bpm === null ? 1 : barSeconds(bpm, meter)

  const playAll = () => {
    if (!previewInput) return
    const first = Math.min(...previewInput.hits)
    preview.playFrom(Math.min(0, Math.floor((first - offset) / barSec)))
  }
  const playHit = (time: number) => preview.playFrom(Math.floor((time - offset) / barSec) - 1)

  const msText = (sec: number) => fmt(t.values.ms, { n: trimNum(sec * 1000, 1) })
  const frText = (sec: number) => fmt(t.values.frames, { n: trimNum(toFrames(sec), 2) })
  const tolText = (sec: number) => (tolUnit === 'frames' ? frText(sec) : msText(sec))

  const tableRows =
    detail && bpm !== null
      ? valid.map((v, i) => {
          const h = detail.hits[i]
          return {
            n: v.n,
            note: v.row.note,
            time: v.row.text.trim(),
            must: v.row.must,
            t: v.t,
            pos: formatBarPos(barPosition(v.t, bpm, offset, meter)),
            errMs: signed(h.err * 1000, 1),
            errFr: signed(toFrames(h.err), 2),
            ok: h.ok,
          }
        })
      : []

  const exportData = () => {
    const c = t.detail.cols
    const header = [c.n, c.note, c.time, c.pos, c.err, c.errFrames, c.result]
    const body = tableRows.map((r) => [
      String(r.n),
      (r.must ? '★ ' : '') + r.note,
      r.time,
      r.pos,
      r.errMs.replace(MINUS, '-'),
      r.errFr.replace(MINUS, '-'),
      r.ok ? t.detail.ok : t.detail.miss,
    ])
    return { header, body }
  }
  const copyTable = () => {
    const { header, body } = exportData()
    void copyText(toDelimited(header, body, '\t')).then((ok) => (ok ? showToast(t.detail.copied) : showToast(t.detail.copyFail, true)))
  }
  const saveCsv = () => {
    if (bpm === null) return
    const { header, body } = exportData()
    // 엑셀이 한글을 바로 읽도록 BOM을 붙인다
    const blob = new Blob(['\uFEFF' + toDelimited(header, body, ',')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fmt(t.detail.fileName, { bpm: trimNum(bpm, 3) })
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const timelineHits: TimelineHit[] = tableRows.map((r) => ({
    n: r.n,
    t: r.t,
    ok: r.ok,
    must: r.must,
    title: `${r.n}. ${r.note ? `${r.note} ` : ''}${r.time} · ${r.pos} · ${r.errMs} ms\n${fmt(t.detail.playFrom, { n: r.n })}`,
  }))
  const movedStart = startSec !== null && settings.offsetMs !== 0 ? formatTime(Math.max(0, startSec + offset), format, fr) : null

  const results = search.status === 'idle' ? [] : search.results

  return (
    <div className={s.page}>
      <header className={s.head}>
        <h1 className={s.title}>{strings.tools['hit-point'].name}</h1>
        <p className={s.intro}>{t.intro}</p>
      </header>

      <div className={s.layout}>
        <div className={s.side}>
          <Section title={t.video.title}>
            <div className={s.field}>
              <span className={s.fieldLabel}>{t.video.format}</span>
              <SegmentedControl<TimeFormat>
                label={t.video.format}
                value={format}
                onChange={changeFormat}
                options={TIME_FORMATS.map((f) => ({ value: f, label: t.video.formats[f] }))}
              />
            </div>
            <div className={s.fieldRow}>
              <label className={s.field}>
                <span className={s.fieldLabel}>{t.video.fps}</span>
                <select className={s.select} value={settings.fps} onChange={(e) => patch({ fps: e.target.value as HitPointSettings['fps'] })}>
                  {FRAME_RATES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {fpsLabel(f)}
                    </option>
                  ))}
                </select>
              </label>
              <label className={s.field}>
                <span className={s.fieldLabel}>{t.video.start}</span>
                <input
                  className={`${s.text} ${s.timeInput} ${startSec === null ? s.invalid : ''}`}
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={startSec === null || undefined}
                  placeholder={t.video.placeholders[format]}
                  value={settings.startText}
                  maxLength={16}
                  onChange={(e) => patch({ startText: e.target.value })}
                />
              </label>
            </div>
            {startSec === null ? <p className={s.error}>{t.video.startInvalid}</p> : <p className={s.small}>{t.video.startHint}</p>}
          </Section>

          <Section title={t.hits.title} aside={<span className={s.unitTag}>{fmt(t.hits.count, { n: valid.length })}</span>}>
            <HitList
              rows={rows}
              status={parsed.map((p) => p.status)}
              placeholder={t.video.placeholders[format]}
              onChange={(hits) => patch({ hits })}
              onSort={sortRows}
              say={showToast}
            />
          </Section>
        </div>

        <div className={s.results}>
          <Section title={t.search.title}>
            <div className={s.field}>
              <span className={s.fieldLabel}>{t.search.bpmRange}</span>
              <div className={s.inline}>
                <NumberField
                  className={s.short}
                  label={t.search.bpmMin}
                  value={settings.bpmMin}
                  min={BPM_LIMIT_MIN}
                  max={BPM_LIMIT_MAX}
                  format={(v) => trimNum(v, 2)}
                  onCommit={(v) => patch({ bpmMin: v })}
                />
                <span className={s.dash} aria-hidden="true">
                  ~
                </span>
                <NumberField
                  className={s.short}
                  label={t.search.bpmMax}
                  value={settings.bpmMax}
                  min={BPM_LIMIT_MIN}
                  max={BPM_LIMIT_MAX}
                  format={(v) => trimNum(v, 2)}
                  onCommit={(v) => patch({ bpmMax: v })}
                />
                <Check checked={settings.integerOnly} onChange={(v) => patch({ integerOnly: v })}>
                  {t.search.integerOnly}
                </Check>
              </div>
              <p className={s.small}>{fmt(t.search.bpmHint, { min: BPM_LIMIT_MIN, max: BPM_LIMIT_MAX })}</p>
            </div>
            <div className={s.field}>
              <span className={s.fieldLabel}>{t.search.grid}</span>
              <SegmentedControl
                label={t.search.grid}
                value={settings.grid}
                onChange={(g) => patch({ grid: g })}
                options={GRIDS.map((g) => ({ value: g, label: t.search.grids[g] }))}
              />
              <p className={s.small}>{t.search.gridHint}</p>
            </div>
            <div className={s.field}>
              <span className={s.fieldLabel}>{t.search.tol}</span>
              <div className={s.inline}>
                <NumberField
                  className={s.short}
                  label={fmt(t.search.tolInput, { unit: t.search.tolUnits[tolUnit] })}
                  value={settings.tolValue}
                  min={TOL_LIMIT[tolUnit].min}
                  max={TOL_LIMIT[tolUnit].max}
                  format={(v) => trimNum(v, 1)}
                  onCommit={(v) => patch({ tolValue: v })}
                />
                <SegmentedControl<TolUnit>
                  label={t.search.tol}
                  value={tolUnit}
                  onChange={changeTolUnit}
                  options={TOL_UNITS.map((u) => ({ value: u, label: t.search.tolUnits[u] }))}
                />
                <span className={s.small}>{`= ${tolUnit === 'frames' ? msText(tolSec) : frText(tolSec)}`}</span>
              </div>
            </div>
            <div className={s.field}>
              <Check checked={settings.searchOffset} onChange={(v) => patch({ searchOffset: v })}>
                {t.search.searchOffset}
              </Check>
              <p className={s.small}>{t.search.searchOffsetHint}</p>
            </div>
          </Section>

          <Section title={t.results.title} aside={search.status === 'busy' ? <span className={s.busy}>{t.results.busy}</span> : undefined}>
            {!params ? (
              <p className={s.small}>{t.results.empty}</p>
            ) : search.status === 'done' && results.length === 0 ? (
              <p className={s.small}>{t.results.none}</p>
            ) : results.length ? (
              <>
                <div className={`${s.tableWrap} ${search.status === 'busy' ? s.stale : ''}`}>
                  <table className={s.table} aria-label={t.results.title} aria-busy={search.status === 'busy'}>
                    <thead>
                      <tr>
                        <th scope="col" className={s.rowHead}>
                          {t.results.bpm}
                        </th>
                        <th scope="col">{t.results.hits}</th>
                        {anyMust && <th scope="col">{t.results.must}</th>}
                        <th scope="col">{t.results.meanErr}</th>
                        {settings.searchOffset && <th scope="col">{t.results.offset}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {results.map((e) => {
                        const selected = bpm === e.bpm && Math.abs(settings.offsetMs - e.offset * 1000) < 1e-6
                        return (
                          <tr key={`${e.bpm}|${e.offset}`} className={selected ? s.selected : undefined}>
                            <th scope="row" className={s.rowHead}>
                              <button
                                type="button"
                                className={s.pickBtn}
                                aria-pressed={selected}
                                aria-label={fmt(t.results.pick, { bpm: trimNum(e.bpm, 3) })}
                                onClick={() => pick(e)}
                              >
                                {trimNum(e.bpm, 3)}
                              </button>
                            </th>
                            <td className={e.ok === e.total ? s.full : undefined}>{fmt(t.results.ratio, { ok: e.ok, total: e.total })}</td>
                            {anyMust && (
                              <td className={e.mustOk === e.mustTotal ? s.full : s.missText}>
                                {fmt(t.results.ratio, { ok: e.mustOk, total: e.mustTotal })}
                              </td>
                            )}
                            <td>{tolText(e.meanErr)}</td>
                            {settings.searchOffset && <td>{`${signed(e.offset * 1000, 1)} ms`}</td>}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                <p className={s.small}>{t.results.hint}</p>
              </>
            ) : null}
          </Section>

          <Section title={t.detail.title}>
            <div className={s.fieldRow}>
              <label className={s.field}>
                <span className={s.fieldLabel}>{t.detail.bpm}</span>
                <NumberField
                  className={s.short}
                  label={t.detail.bpm}
                  value={bpm}
                  min={BPM_LIMIT_MIN}
                  max={BPM_LIMIT_MAX}
                  format={(v) => trimNum(v, 3)}
                  onCommit={(v) => patch({ bpm: Number(v.toFixed(3)) })}
                />
              </label>
              <label className={s.field}>
                <span className={s.fieldLabel}>{t.detail.offset}</span>
                <NumberField
                  className={s.short}
                  label={t.detail.offset}
                  value={settings.offsetMs}
                  min={-10000}
                  max={10000}
                  format={(v) => trimNum(v, 1)}
                  onCommit={(v) => patch({ offsetMs: v })}
                />
              </label>
              <div className={s.field}>
                <span className={s.fieldLabel}>{t.detail.meter}</span>
                <div className={s.inline}>
                  <select
                    className={s.select}
                    aria-label={t.detail.numerator}
                    value={meter.num}
                    onChange={(e) => patch({ meter: { ...meter, num: Number(e.target.value) } })}
                  >
                    {NUMERATORS.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                  <span className={s.dash} aria-hidden="true">
                    /
                  </span>
                  <select
                    className={s.select}
                    aria-label={t.detail.denominator}
                    value={meter.den}
                    onChange={(e) => patch({ meter: { ...meter, den: Number(e.target.value) } })}
                  >
                    {DENOMINATORS.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            {movedStart && <p className={s.small}>{fmt(t.detail.offsetHint, { tc: movedStart })}</p>}

            {bpm === null || !detail ? (
              <p className={s.small}>{t.detail.none}</p>
            ) : !valid.length ? (
              <p className={s.small}>{t.results.empty}</p>
            ) : (
              <>
                <div className={s.playRow}>
                  {preview.playing ? (
                    <Button variant="primary" icon="stop" onClick={preview.stop}>
                      {t.detail.stop}
                    </Button>
                  ) : (
                    <Button variant="primary" icon="play" onClick={playAll}>
                      {t.detail.play}
                    </Button>
                  )}
                  <span className={s.summary}>{fmt(t.detail.summary, { ok: detail.ok, total: detail.total })}</span>
                </div>
                <p className={s.small}>{t.detail.playHint}</p>

                <Timeline
                  hits={timelineHits}
                  bpm={bpm}
                  offset={offset}
                  meter={meter}
                  playing={preview.playing}
                  playheadAt={preview.playheadAt}
                  onSeek={preview.playFromBeat}
                  onPlayHit={playHit}
                  onStop={preview.stop}
                  label={fmt(t.detail.timeline, { ok: detail.ok, miss: detail.total - detail.ok })}
                  cursorLabel={t.detail.cursor}
                  posText={(bar, beat) => fmt(t.detail.beatPos, { bar, beat })}
                  hint={t.detail.timelineHint}
                />

                <div className={s.tableWrap}>
                  <table className={`${s.table} ${s.detailTable}`} aria-label={t.detail.title}>
                    <thead>
                      <tr>
                        <th scope="col" className={s.rowHead}>
                          {t.detail.cols.n}
                        </th>
                        <th scope="col" className={s.left}>
                          {t.detail.cols.note}
                        </th>
                        <th scope="col">{t.detail.cols.time}</th>
                        <th scope="col">{t.detail.cols.pos}</th>
                        <th scope="col">{t.detail.cols.err}</th>
                        <th scope="col">{t.detail.cols.errFrames}</th>
                        <th scope="col">{t.detail.cols.result}</th>
                        <th scope="col">
                          <span className="visually-hidden">{t.detail.cols.play}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {tableRows.map((r) => (
                        <tr key={r.n}>
                          <th scope="row" className={s.rowHead}>
                            {r.must ? `★${r.n}` : r.n}
                          </th>
                          <td className={`${s.left} ${s.noteCell}`}>{r.note}</td>
                          <td>{r.time}</td>
                          <td>{r.pos}</td>
                          <td>{r.errMs}</td>
                          <td>{r.errFr}</td>
                          <td className={r.ok ? s.okText : s.missText}>{r.ok ? t.detail.ok : t.detail.miss}</td>
                          <td>
                            <Button iconOnly icon="play" variant="ghost" className={s.rowPlay} onClick={() => playHit(r.t)}>
                              {fmt(t.detail.playFrom, { n: r.n })}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className={s.small}>{t.detail.posHint}</p>
                <div className={s.listActions}>
                  <Button icon="copy" onClick={copyTable}>
                    {t.detail.copy}
                  </Button>
                  <Button onClick={saveCsv}>{t.detail.csv}</Button>
                </div>
              </>
            )}
          </Section>
        </div>
      </div>

      <Toast toast={toast} onDone={clearToast} />
    </div>
  )
}
