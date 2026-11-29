import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { loadVF, vfKey } from '../../../../components/staff/vexflow'
import { useSettings } from '../../../../lib/settings'
import type { SpelledPitch } from '../../../../music/pitch'
import { accidentals } from '../logic/staff'
import s from '../ScaleFinderTool.module.css'

const HEIGHT = 150
const TOP = 30
const MAX_WIDTH = 640
/** 음 하나에 필요한 최소 폭. 좁은 화면에서 음이 많으면 오선보만 가로로 넘긴다 */
const MIN_PER_NOTE = 34
const CLEF_SPACE = 56

export function ScaleStaff({ notes, active, label }: { notes: readonly SpelledPitch[]; active: number | null; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [failed, setFailed] = useState(false)
  const theme = useSettings().theme

  useLayoutEffect(() => {
    const el = ref.current?.parentElement
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(Math.round(el.clientWidth)))
    ro.observe(el)
    setWidth(Math.round(el.clientWidth))
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el || !width || !notes.length) return
    let cancelled = false
    loadVF()
      .then((VF) => {
        if (cancelled) return
        el.innerHTML = ''
        const css = getComputedStyle(document.documentElement)
        const color = css.getPropertyValue('--text').trim() || '#121a1c'
        const hi = css.getPropertyValue('--correct').trim() || '#2e7a20'
        const w = Math.max(Math.min(width, MAX_WIDTH), CLEF_SPACE + notes.length * MIN_PER_NOTE + 16)
        const renderer = new VF.Renderer(el, VF.Renderer.Backends.SVG)
        renderer.resize(w, HEIGHT)
        const ctx = renderer.getContext()
        ctx.setFillStyle(color)
        ctx.setStrokeStyle(color)
        const stave = new VF.Stave(6, TOP, w - 12).addClef('treble')
        stave.setContext(ctx).draw()
        const accs = accidentals(notes)
        const vfNotes = notes.map((p, i) => {
          const n = new VF.StaveNote({ keys: [vfKey(p)], duration: 'w', clef: 'treble' })
          if (accs[i]) n.addModifier(new VF.Accidental(accs[i]!), 0)
          const c = i === active ? hi : color
          n.setStyle({ fillStyle: c, strokeStyle: c })
          // 덧줄은 기본색(검정)으로 그려지므로 다크 모드에서 안 보인다. 음표와 같은 색으로
          n.setLedgerLineStyle({ fillStyle: c, strokeStyle: c })
          return n
        })
        const voice = new VF.Voice({ numBeats: 4 * notes.length, beatValue: 4 }).addTickables(vfNotes)
        new VF.Formatter().joinVoices([voice]).format([voice], w - 12 - (stave.getNoteStartX() - 6) - 20)
        voice.draw(ctx, stave)
        const svg = el.querySelector('svg')
        if (svg) {
          svg.setAttribute('role', 'img')
          svg.setAttribute('aria-label', label)
        }
        setFailed(false)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [notes, active, width, theme, label])

  return (
    <div className={s.staffWrap}>
      <div ref={ref} className={s.staff} />
      {failed && <p className={s.small}>{label}</p>}
    </div>
  )
}
