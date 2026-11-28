import { useId, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Button } from '../../../../components/ui/Button'
import { Icon } from '../../../../components/ui/Icon'
import { SegmentedControl } from '../../../../components/ui/SegmentedControl'
import { fmt, useStrings } from '../../../../i18n'
import { clampSwing, SWING_MAX, SWING_MIN, swingActive, type Subdivision } from '../logic/bar'
import { acceptsGroups, groupPresets, parseGroups, type ClickUnit } from '../logic/meter'
import {
  BARS_MAX,
  BARS_MIN,
  BLOCK_MAX,
  moveBlock,
  parseSequence,
  SEQUENCE_SUBS,
  serializeSequence,
  subSkipped,
  type Block,
  type ParseError,
  type SequenceSettings,
} from '../logic/sequence'
import { clampTempo, displayTempo, formatTempo, parseTempoInput, setDisplayTempo, TEMPO_MAX, TEMPO_MIN, type NoteValue } from '../logic/tempo'
import s from '../MetronomeTool.module.css'
import { NoteGlyph } from './NoteGlyph'
import { MeterFields, Section } from './Panels'

/** 블록 요약: "7/8 (2+2+3) × 2" */
function BlockSummary({ block, ref_ }: { block: Block; ref_: NoteValue }) {
  const t = useStrings().metronome.sequence
  return (
    <span className={s.blockSummary}>
      <strong className={s.blockMeter}>
        {block.meter.num}/{block.meter.den}
      </strong>
      {block.groups && <span className={s.blockGroups}>({block.groups.join('+')})</span>}
      <span className={s.blockBars}>{fmt(t.bars, { n: block.bars })}</span>
      {block.quarterBpm !== null && (
        <span className={s.blockTempo}>
          <NoteGlyph value={ref_} /> = {formatTempo(displayTempo(block.quarterBpm, ref_))}
        </span>
      )}
    </span>
  )
}

interface ListProps {
  settings: SequenceSettings
  selectedId: string
  onSelect: (id: string) => void
  onBlocks: (blocks: Block[]) => void
  onAdd: () => void
  onDuplicate: (id: string) => void
  onRemove: (id: string) => void
  onRepeat: (v: boolean) => void
  /** 재생 중인 블록과 블록 안 마디 (정지 중이면 null) */
  current: { block: number; bar: number } | null
}

/**
 * 블록 목록. 손잡이를 끌어 순서를 바꾸고(마우스, 터치), ↑↓ 버튼으로도 옮길 수 있다(키보드, 화면 낭독기).
 * 재생 중인 블록은 강조하고 블록 안 진행 막대(마디 단위)를 보여 준다.
 */
export function BlockList({ settings, selectedId, onSelect, onBlocks, onAdd, onDuplicate, onRemove, onRepeat, current }: ListProps) {
  const t = useStrings().metronome.sequence
  const { blocks } = settings
  const listRef = useRef<HTMLOListElement>(null)
  const [dragId, setDragId] = useState<string | null>(null)

  const onHandleDown = (e: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragId(id)
  }
  const onHandleMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!dragId || !listRef.current) return
    const items = [...listRef.current.querySelectorAll<HTMLElement>(':scope > li')]
    const from = blocks.findIndex((b) => b.id === dragId)
    // 포인터가 이웃 블록의 가운데를 넘으면 그 자리로
    let to = from
    items.forEach((el, i) => {
      const r = el.getBoundingClientRect()
      const mid = r.top + r.height / 2
      if (i < from && e.clientY < mid) to = Math.min(to, i)
      if (i > from && e.clientY > mid) to = Math.max(to, i)
    })
    if (to !== from) onBlocks(moveBlock(blocks, from, to))
  }
  const onHandleUp = () => setDragId(null)

  return (
    <Section title={t.blocks}>
      <label className={s.check}>
        <input type="checkbox" checked={settings.repeat} onChange={(e) => onRepeat(e.target.checked)} />
        {t.repeat}
      </label>
      <ol className={s.blockList} ref={listRef}>
        {blocks.map((b, i) => {
          const n = i + 1
          const playing = current?.block === i
          const skipped = subSkipped(settings, b)
          return (
            <li
              key={b.id}
              className={`${s.blockItem} ${b.id === selectedId ? s.blockSelected : ''} ${playing ? s.blockPlaying : ''} ${dragId === b.id ? s.blockDragging : ''}`}
            >
              <button
                type="button"
                className={s.blockHandle}
                aria-label={fmt(t.drag, { n })}
                title={fmt(t.drag, { n })}
                onPointerDown={(e) => onHandleDown(e, b.id)}
                onPointerMove={onHandleMove}
                onPointerUp={onHandleUp}
                onPointerCancel={onHandleUp}
                tabIndex={-1}
              >
                <Icon name="grip" size={18} />
              </button>
              <button
                type="button"
                className={s.blockMain}
                aria-pressed={b.id === selectedId}
                aria-label={`${fmt(t.block, { n })}: ${b.meter.num}/${b.meter.den}${b.groups ? ` (${b.groups.join('+')})` : ''}, ${fmt(t.bars, { n: b.bars })}`}
                onClick={() => onSelect(b.id)}
              >
                <span className={s.blockNum}>{n}</span>
                <BlockSummary block={b} ref_={settings.ref} />
                {skipped && <span className={s.blockBadge}>{t.subSkipped}</span>}
              </button>
              <span className={s.blockActions}>
                <Button iconOnly icon="arrowUp" variant="ghost" disabled={i === 0} onClick={() => onBlocks(moveBlock(blocks, i, i - 1))}>
                  {fmt(t.moveUp, { n })}
                </Button>
                <Button
                  iconOnly
                  icon="arrowDown"
                  variant="ghost"
                  disabled={i === blocks.length - 1}
                  onClick={() => onBlocks(moveBlock(blocks, i, i + 1))}
                >
                  {fmt(t.moveDown, { n })}
                </Button>
                <Button iconOnly icon="copy" variant="ghost" disabled={blocks.length >= BLOCK_MAX} onClick={() => onDuplicate(b.id)}>
                  {fmt(t.duplicate, { n })}
                </Button>
                <Button iconOnly icon="trash" variant="ghost" disabled={blocks.length <= 1} onClick={() => onRemove(b.id)}>
                  {fmt(t.remove, { n })}
                </Button>
              </span>
              {playing && current && (
                <span className={s.blockProgress} aria-hidden="true">
                  <span style={{ width: `${((current.bar + 1) / b.bars) * 100}%` }} />
                </span>
              )}
            </li>
          )
        })}
      </ol>
      <div className={s.inline}>
        <Button icon="plus" onClick={onAdd} disabled={blocks.length >= BLOCK_MAX}>
          {t.add}
        </Button>
        {blocks.length >= BLOCK_MAX && <p className={s.small}>{fmt(t.full, { max: BLOCK_MAX })}</p>}
      </div>
    </Section>
  )
}

// ── 블록 편집 ─────────────────────────────────────

interface EditorProps {
  block: Block
  index: number
  unit: ClickUnit
  ref_: NoteValue
  /** 블록 템포를 처음 켤 때의 값 (지금 전체 템포) */
  globalQuarterBpm: number
  onChange: (patch: Partial<Omit<Block, 'id'>>) => void
}

/** 블록 하나 편집: 박자, 마디 수, 강세 그룹, 블록 템포 */
export function BlockEditor({ block, index, unit, ref_, globalQuarterBpm, onChange }: EditorProps) {
  const strings = useStrings()
  const t = strings.metronome.sequence
  const ta = strings.metronome.accent
  const barsId = useId()
  const groupsId = useId()
  const tempoId = useId()
  const errId = useId()
  const presets = groupPresets(block.meter, unit)
  const groupKey = block.groups?.join('+') ?? null
  const [groupText, setGroupText] = useState(block.groups && !presets.some((p) => p.id === groupKey) ? groupKey! : '')
  const [groupError, setGroupError] = useState<string | null>(null)
  const shownBlockTempo = block.quarterBpm !== null ? displayTempo(block.quarterBpm, ref_) : null
  const [tempoText, setTempoText] = useState(shownBlockTempo !== null ? formatTempo(shownBlockTempo) : '')

  const applyGroups = () => {
    const r = parseGroups(groupText, block.meter.num)
    if (r.ok) {
      setGroupError(null)
      onChange({ groups: r.groups })
      setGroupText(r.groups.join('+'))
    } else {
      setGroupError(
        r.error === 'empty' ? ta.errEmpty : r.error === 'format' ? ta.errFormat : fmt(ta.errSum, { sum: r.sum ?? 0, beats: block.meter.num }),
      )
    }
  }

  const commitTempo = () => {
    const v = parseTempoInput(tempoText)
    if (v === null) {
      setTempoText(shownBlockTempo !== null ? formatTempo(shownBlockTempo) : '')
      return
    }
    const c = clampTempo(v)
    setTempoText(formatTempo(c.value))
    onChange({ quarterBpm: setDisplayTempo(c.value, ref_).quarterBpm })
  }

  return (
    <Section title={fmt(t.editor, { n: index + 1 })}>
      <MeterFields meter={block.meter} onMeter={(meter) => onChange({ meter })} />

      <div className={s.field}>
        <label htmlFor={barsId} className={s.fieldLabel}>
          {t.barsLabel}
        </label>
        <div className={s.inline}>
          <Button iconOnly icon="minus" disabled={block.bars <= BARS_MIN} onClick={() => onChange({ bars: block.bars - 1 })}>
            {t.barsMinus}
          </Button>
          <input
            id={barsId}
            type="number"
            className={s.num}
            min={BARS_MIN}
            max={BARS_MAX}
            step={1}
            value={block.bars}
            onChange={(e) => {
              const v = Number(e.target.value)
              if (Number.isFinite(v) && v >= 1) onChange({ bars: v })
            }}
          />
          <Button iconOnly icon="plus" disabled={block.bars >= BARS_MAX} onClick={() => onChange({ bars: block.bars + 1 })}>
            {t.barsPlus}
          </Button>
        </div>
      </div>

      <div className={s.field}>
        <span className={s.fieldLabel}>{t.groups}</span>
        {!acceptsGroups(block.meter, unit) ? (
          <p className={s.small}>{t.bigNoGroups}</p>
        ) : (
          <>
            <div className={s.chips}>
              <button type="button" className={s.chip} aria-pressed={block.groups === null} onClick={() => onChange({ groups: null })}>
                {t.groupsDefault}
              </button>
              {presets.map((p) => {
                const g = p.groups ? [...p.groups] : [block.meter.num]
                const id = g.join('+')
                return (
                  <button key={p.id} type="button" className={s.chip} aria-pressed={groupKey === id} onClick={() => onChange({ groups: g })}>
                    {p.groups ? p.id : ta.first}
                  </button>
                )
              })}
            </div>
            <label htmlFor={groupsId} className="visually-hidden">
              {ta.custom}
            </label>
            <form
              className={s.inline}
              onSubmit={(e) => {
                e.preventDefault()
                applyGroups()
              }}
            >
              <input
                id={groupsId}
                className={s.text}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder={ta.placeholder}
                value={groupText}
                maxLength={40}
                aria-invalid={groupError ? true : undefined}
                aria-describedby={groupError ? errId : undefined}
                onChange={(e) => setGroupText(e.target.value)}
              />
              <Button type="submit">{ta.apply}</Button>
            </form>
            {groupError && (
              <p id={errId} className={s.error} role="alert">
                {groupError}
              </p>
            )}
          </>
        )}
      </div>

      <div className={s.field}>
        <label className={s.check}>
          <input
            type="checkbox"
            checked={block.quarterBpm !== null}
            onChange={(e) => {
              if (e.target.checked) {
                setTempoText(formatTempo(displayTempo(globalQuarterBpm, ref_)))
                onChange({ quarterBpm: globalQuarterBpm })
              } else onChange({ quarterBpm: null })
            }}
          />
          {t.ownTempo}
        </label>
        {block.quarterBpm !== null && (
          <div className={s.inline}>
            <NoteGlyph value={ref_} label={strings.metronome.notes[ref_]} />
            <span aria-hidden="true">=</span>
            <input
              id={tempoId}
              className={s.num}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              aria-label={fmt(t.ownTempoInput, { min: TEMPO_MIN, max: TEMPO_MAX })}
              value={tempoText}
              maxLength={6}
              onChange={(e) => setTempoText(e.target.value)}
              onBlur={commitTempo}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitTempo()
                }
              }}
            />
          </div>
        )}
      </div>
    </Section>
  )
}

// ── 텍스트 빠른 입력 ─────────────────────────────

function errorText(t: ReturnType<typeof useStrings>['metronome']['sequence'], e: ParseError): string {
  switch (e.kind) {
    case 'empty':
      return t.errors.empty
    case 'tooMany':
      return fmt(t.errors.tooMany, { max: e.max })
    case 'groups':
      return e.sum === 0
        ? fmt(t.errors.groupsFormat, { item: e.item, text: e.text })
        : fmt(t.errors.groups, { item: e.item, text: e.text, sum: e.sum, beats: e.beats })
    default:
      return fmt(t.errors[e.kind], { item: e.item, text: e.text })
  }
}

interface TextProps {
  blocks: readonly Block[]
  ref_: NoteValue
  onApply: (blocks: Block[]) => void
  canUndo: boolean
  onUndo: () => void
}

/**
 * 텍스트로 입력: "4/4*2, 7/8(2+2+3), 5/4(3+2)@90". 적용하면 시퀀스를 통째로 바꾸고, 바로 되돌릴 수 있다.
 * 블록 목록이 바뀌면 부모가 key를 바꿔 이 칸을 새 텍스트로 다시 채운다.
 */
export function SequenceText({ blocks, ref_, onApply, canUndo, onUndo }: TextProps) {
  const t = useStrings().metronome.sequence
  const [text, setText] = useState(() => serializeSequence(blocks, ref_))
  const [error, setError] = useState<string | null>(null)
  const id = useId()
  const hintId = useId()
  const errId = useId()

  const apply = () => {
    const r = parseSequence(text, ref_)
    if (!r.ok) {
      setError(errorText(t, r.error))
      return
    }
    setError(null)
    onApply(r.blocks)
  }

  return (
    <Section title={t.text}>
      <label htmlFor={id} className="visually-hidden">
        {t.text}
      </label>
      <textarea
        id={id}
        className={s.textarea}
        rows={2}
        spellCheck={false}
        autoComplete="off"
        value={text}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${hintId}${error ? ` ${errId}` : ''}`}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            apply()
          }
        }}
      />
      <p id={hintId} className={s.small}>
        {t.textHint}
      </p>
      {error && (
        <p id={errId} className={s.error} role="alert">
          {error}
        </p>
      )}
      <div className={s.inline}>
        <Button variant="primary" onClick={apply}>
          {t.apply}
        </Button>
        {canUndo && (
          <Button icon="replay" onClick={onUndo}>
            {t.undo}
          </Button>
        )}
      </div>
    </Section>
  )
}

// ── 소리와 세분 (시퀀스 전체) ───────────────────────

interface SoundSubProps {
  settings: SequenceSettings
  onUnit: (u: ClickUnit) => void
  onSub: (s: Subdivision) => void
  onSwing: (v: number) => void
}

export function SequenceSubPanel({ settings, onUnit, onSub, onSwing }: SoundSubProps) {
  const strings = useStrings()
  const t = strings.metronome
  const swingId = useId()
  const swingOn = swingActive(settings.sub)
  return (
    <Section title={t.sequence.settings}>
      <div className={s.field}>
        <span className={s.fieldLabel}>{t.meter.unit}</span>
        <SegmentedControl<ClickUnit>
          label={t.meter.unit}
          value={settings.unit}
          onChange={onUnit}
          options={[
            {
              value: 'big',
              label: (
                <span className={s.withNote}>
                  {t.meter.big} <NoteGlyph value="quarter." />
                </span>
              ),
              ariaLabel: `${t.meter.big} (${t.notes['quarter.']})`,
            },
            {
              value: 'unit',
              label: (
                <span className={s.withNote}>
                  {fmt(t.meter.every, { note: t.notes.eighth })} <NoteGlyph value="eighth" />
                </span>
              ),
              ariaLabel: fmt(t.meter.every, { note: t.notes.eighth }),
            },
          ]}
        />
        <p className={s.small}>{t.sequence.unitHint}</p>
      </div>
      <div className={s.field}>
        <span className={s.fieldLabel}>{t.sub.label}</span>
        <SegmentedControl<Subdivision>
          label={t.sub.label}
          value={settings.sub}
          onChange={onSub}
          options={SEQUENCE_SUBS.map((o) => ({ value: o, label: t.sub.options[o] }))}
        />
        <p className={s.small}>{t.sequence.subHint}</p>
      </div>
      <div className={s.field}>
        <label htmlFor={swingId} className={s.fieldLabel}>
          {t.sub.swing}
        </label>
        <div className={s.rangeRow}>
          <input
            id={swingId}
            type="range"
            className={s.range}
            min={SWING_MIN}
            max={SWING_MAX}
            step={1}
            value={settings.swing}
            disabled={!swingOn}
            aria-valuetext={`${settings.swing}%`}
            onChange={(e) => onSwing(clampSwing(Number(e.target.value)))}
          />
          <output className={s.volValue} htmlFor={swingId}>
            {settings.swing}%
          </output>
        </div>
        <p className={s.small}>{t.sub.swingHint}</p>
      </div>
    </Section>
  )
}
