import { KeyboardDock as Dock } from '../../../../components/keyboard/KeyboardDock'
import { PianoKeyboard } from '../../../../components/keyboard/PianoKeyboard'
import { fmt, useStrings } from '../../../../i18n'
import { useNotation } from '../../../../lib/notation'
import s from '../ScaleFinderTool.module.css'

export interface LegendItem {
  kind: 'input' | 'scale' | 'tonic' | 'playing'
  label: string
}

/** 아래 고정 건반 + 범례. 문구는 코드 판별기 건반 문구를 같이 쓴다 */
export function KeyboardDock({
  accumulated,
  held,
  onToggle,
  marks,
  active,
  legend,
  aside,
}: {
  accumulated: ReadonlySet<number>
  held?: ReadonlySet<number>
  onToggle: (midi: number) => void
  marks: { input: ReadonlySet<number>; scale: ReadonlySet<number>; tonic: number | null }
  active: ReadonlySet<number>
  legend: readonly LegendItem[]
  /** 범례 줄 오른쪽 끝 (MIDI 연결) */
  aside?: React.ReactNode
}) {
  const t = useStrings().chordFinder.keyboard
  const { naming } = useNotation()
  return (
    <Dock
      label={t.label}
      top={
        // 범례 항목과 MIDI 표시를 한 흐름으로 줄바꿈해서, 좁은 화면에서도 남는 줄 끝에 MIDI가 붙게 한다
        <div className={s.legendRow}>
          <ul className={s.legend}>
            {legend.map((l) => (
              <li key={l.kind}>
                <span className={`${s.swatch} ${s[`swatch_${l.kind}`]}`} aria-hidden="true" />
                {l.label}
              </li>
            ))}
          </ul>
          {aside && <div className={s.legendAside}>{aside}</div>}
        </div>
      }
    >
      <PianoKeyboard
        compact
        accumulated={accumulated}
        held={held ?? EMPTY}
        onToggle={onToggle}
        naming={naming}
        scaleMarks={marks}
        active={active}
        labels={{
          keyboard: t.label,
          octaveDown: t.octaveDown,
          octaveUp: t.octaveUp,
          below: (n) => fmt(t.below, { n }),
          above: (n) => fmt(t.above, { n }),
          middleC: t.middleC,
        }}
      />
    </Dock>
  )
}

const EMPTY: ReadonlySet<number> = new Set()
