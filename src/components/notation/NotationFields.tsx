import { useId } from 'react'
import { useStrings } from '../../i18n'
import { updateNotation, useNotation } from '../../lib/notation'
import { STYLE_OPTIONS } from '../../tools/tools/chord-finder/logic/naming'
import { SegmentedControl } from '../ui/SegmentedControl'
import s from './NotationFields.module.css'

type StyleKey = keyof typeof STYLE_OPTIONS

const EXAMPLES: Record<StyleKey, (v: string) => string> = {
  maj7: (v) => `C${v}`,
  minor: (v) => `C${v}`,
  halfDim: (v) => (v === 'ø' ? 'Cø' : `C${v}`),
  dim: (v) => `C${v}`,
  aug: (v) => `C${v}`,
}

/**
 * 공통 표기 설정 (코드 표기 스타일, 옥타브 이름, 독일식, 이동도).
 * 바꾸면 이 설정을 쓰는 모든 툴에 바로 반영된다. 문구는 코드 판별기 설정 문구를 같이 쓴다.
 */
export function NotationFields({
  show = { style: true, octave: true, german: true, movable: true },
  movableEnabled = true,
  plainHalfDim = false,
}: {
  show?: { style?: boolean; octave?: boolean; german?: boolean; movable?: boolean }
  /** 이동도는 으뜸음(Key)이 있어야 의미가 있다 */
  movableEnabled?: boolean
  /** 로마숫자(클래식/재즈) 구분이 없는 툴: 하프 디미니시 설명에서 클래식 안내를 뺀다 */
  plainHalfDim?: boolean
}) {
  const t = useStrings().chordFinder.settings
  const n = useNotation()
  const name = useId()
  const rows: { key: StyleKey; label: string }[] = [
    { key: 'maj7', label: t.maj7 },
    { key: 'minor', label: t.minor },
    { key: 'halfDim', label: plainHalfDim ? t.halfDimPlain : t.halfDim },
    { key: 'dim', label: t.dim },
    { key: 'aug', label: t.aug },
  ]
  return (
    <>
      {show.style && (
        <fieldset className={s.fieldset}>
          <legend className={s.fieldLabel}>{t.style}</legend>
          {rows.map((r) => (
            <div key={r.key} className={s.styleRow}>
              <span className={s.styleLabel}>{r.label}</span>
              <SegmentedControl<string>
                label={r.label}
                value={n.style[r.key]}
                onChange={(v) => updateNotation({ style: { ...n.style, [r.key]: v } })}
                options={(STYLE_OPTIONS[r.key] as readonly string[]).map((v) => ({ value: v, label: EXAMPLES[r.key](v) }))}
              />
            </div>
          ))}
        </fieldset>
      )}
      {show.octave && (
        <fieldset className={`${s.fieldset} ${s.tight}`}>
          <legend className={s.fieldLabel}>{t.octave}</legend>
          <label className={s.check}>
            <input type="radio" name={name} checked={n.naming === 'scientific'} onChange={() => updateNotation({ naming: 'scientific' })} />
            {t.scientific}
          </label>
          <label className={s.check}>
            <input type="radio" name={name} checked={n.naming === 'yamaha'} onChange={() => updateNotation({ naming: 'yamaha' })} />
            {t.yamaha}
          </label>
        </fieldset>
      )}
      {(show.german || show.movable) && (
        <div className={s.tight}>
          {show.german && (
            <label className={s.check}>
              <input type="checkbox" checked={n.german} onChange={(e) => updateNotation({ german: e.target.checked })} />
              {t.german}
            </label>
          )}
          {show.movable && (
            <>
              <label className={s.check}>
                <input
                  type="checkbox"
                  checked={movableEnabled && n.movable}
                  disabled={!movableEnabled}
                  onChange={(e) => updateNotation({ movable: e.target.checked })}
                />
                {t.movable}
              </label>
              {!movableEnabled && <p className={s.checkHint}>{t.movableDisabled}</p>}
            </>
          )}
        </div>
      )}
    </>
  )
}
