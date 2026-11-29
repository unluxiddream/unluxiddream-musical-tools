import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSettings } from '../../../../lib/settings'
import { midiOf, tonalName, type SpelledPitch } from '../../../../music/pitch'
import { parentMajor, type Key } from '../logic/keys'
import { displayedAccidental, signatureAccidentals } from '../logic/staff'
import s from '../ChordFinderTool.module.css'

type VF = typeof import('vexflow/bravura')
let vfPromise: Promise<VF> | null = null
const loadVF = () => (vfPromise ??= import('vexflow/bravura'))

function vfKey(p: SpelledPitch): string {
  const acc = p.acc > 0 ? '#'.repeat(p.acc) : 'b'.repeat(-p.acc)
  return `${p.letter.toLowerCase()}${acc}/${p.octave}`
}

interface Props {
  notes: readonly SpelledPitch[]
  keyCtx: Key | null
  symbol: string
  roman: string | null
  emptyHint: string
  label: string
}

const TOP = 12
const GAP = 98
const BOTTOM = 36
const HEIGHT = TOP + GAP + 80 + BOTTOM
const MAX_WIDTH = 260
const SVG_NS = 'http://www.w3.org/2000/svg'

function addText(svg: SVGSVGElement, text: string, x: number, y: number, opts: { size: number; weight: number; family: string; color: string }) {
  const el = document.createElementNS(SVG_NS, 'text')
  el.setAttribute('x', String(x))
  el.setAttribute('y', String(y))
  el.setAttribute('text-anchor', 'middle')
  el.setAttribute('fill', opts.color)
  el.setAttribute('stroke', 'none')
  el.setAttribute('font-size', String(opts.size))
  el.setAttribute('font-weight', String(opts.weight))
  el.setAttribute('font-family', opts.family)
  el.textContent = text
  svg.appendChild(el)
  return el
}

export function Staff({ notes, keyCtx, symbol, roman, emptyHint, label }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [failed, setFailed] = useState(false)
  const theme = useSettings().theme

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(Math.round(el.clientWidth)))
    ro.observe(el)
    setWidth(Math.round(el.clientWidth))
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el || !width) return
    let cancelled = false
    loadVF()
      .then((VF) => {
        if (cancelled) return
        el.innerHTML = ''
        const css = getComputedStyle(document.documentElement)
        const color = css.getPropertyValue('--text').trim() || '#121a1c'
        const muted = css.getPropertyValue('--text-2').trim() || color
        const family = getComputedStyle(document.body).fontFamily
        const renderer = new VF.Renderer(el, VF.Renderer.Backends.SVG)
        const w = Math.max(220, Math.min(width, MAX_WIDTH))
        renderer.resize(w, HEIGHT)
        const ctx = renderer.getContext()
        ctx.setFillStyle(color)
        ctx.setStrokeStyle(color)

        const x = 18
        const staveW = w - x - 8
        const treble = new VF.Stave(x, TOP, staveW).addClef('treble')
        const bass = new VF.Stave(x, TOP + GAP, staveW).addClef('bass')
        if (keyCtx) {
          const spec = tonalName(parentMajor(keyCtx))
          treble.addKeySignature(spec)
          bass.addKeySignature(spec)
        }
        treble.setContext(ctx).draw()
        bass.setContext(ctx).draw()
        for (const type of ['brace', 'singleLeft', 'singleRight'] as const) {
          new VF.StaveConnector(treble, bass).setType(type).setContext(ctx).draw()
        }

        const sig = signatureAccidentals(keyCtx)
        const placed: InstanceType<VF['StaveNote']>[] = []
        const accsOf = new Map<InstanceType<VF['StaveNote']>, (string | null)[]>()
        const make = (ps: SpelledPitch[], clef: 'treble' | 'bass') => {
          if (ps.length === 0) return null
          const note = new VF.StaveNote({ keys: ps.map(vfKey), duration: 'w', clef })
          const accs = ps.map((p) => displayedAccidental(p, sig))
          accs.forEach((a, i) => {
            if (a) note.addModifier(new VF.Accidental(a), i)
          })
          note.setStyle({ fillStyle: color, strokeStyle: color })
          placed.push(note)
          accsOf.set(note, accs)
          return new VF.Voice({ numBeats: 4, beatValue: 4 }).addTickables([note])
        }
        const up = make(notes.filter((n) => midiOf(n) >= 60), 'treble')
        const down = make(notes.filter((n) => midiOf(n) < 60), 'bass')
        const voices = [up, down].filter((v): v is NonNullable<typeof v> => v !== null)
        const svg = el.querySelector('svg')!
        let center = x + staveW / 2
        let top = treble.getTopLineTopY()
        let bottom = bass.getBottomLineBottomY()
        if (voices.length) {
          const fmt = new VF.Formatter()
          voices.forEach((v) => fmt.joinVoices([v]))
          fmt.format(voices, 0)
          if (up) up.draw(ctx, treble)
          if (down) down.draw(ctx, bass)
          const groups = placed.map((n) => n.getSVGElement()).filter((e): e is SVGGElement => e instanceof SVGGElement)
          const bb = groups.map((g) => g.getBBox())
          const left = Math.min(...bb.map((b) => b.x))
          const right = Math.max(...bb.map((b) => b.x + b.width))
          const groupW = right - left
          center = Math.max(center, treble.getNoteStartX() + groupW / 2 + 6)
          center = Math.min(center, x + staveW - groupW / 2 - 6)
          const dx = center - (left + right) / 2
          groups.forEach((g) => g.setAttribute('transform', `translate(${dx.toFixed(1)},0)`))
          const reach = (acc: string | null): [number, number] => {
            if (acc === 'b' || acc === 'bb') return [17, 6]
            if (acc === '#' || acc === 'n') return [14, 14]
            return [6, 6]
          }
          const highest = placed[0]
          const lowest = placed[placed.length - 1]
          const ysTop = highest.getYs()
          const accTop = accsOf.get(highest) ?? []
          top = Math.min(top, ...ysTop.map((y, i) => y - reach(accTop[i] ?? null)[0]))
          const ysBottom = lowest.getYs()
          const accBottom = accsOf.get(lowest) ?? []
          bottom = Math.max(bottom, ...ysBottom.map((y, i) => y + reach(accBottom[i] ?? null)[1]))
        }
        const symbolY = top - 8
        const romanY = bottom + 20
        const extraTop = symbol && symbolY < 20 ? Math.ceil(20 - symbolY) : 0
        const extraBottom = roman && romanY > HEIGHT - 6 ? Math.ceil(romanY - (HEIGHT - 6)) : 0
        if (extraTop || extraBottom) {
          svg.setAttribute('viewBox', `0 ${-extraTop} ${w} ${HEIGHT + extraTop + extraBottom}`)
          svg.setAttribute('height', String(HEIGHT + extraTop + extraBottom))
        }
        if (symbol) addText(svg, symbol, center, symbolY, { size: 19, weight: 700, family, color })
        if (roman) {
          addText(svg, roman, center, romanY, {
            size: 18,
            weight: 400,
            family: 'Times New Roman, Georgia, serif',
            color: muted,
          })
        }
        svg.setAttribute('role', 'img')
        svg.setAttribute('aria-label', label)
        setFailed(false)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [notes, keyCtx, width, theme, label, symbol, roman])

  return (
    <div className={s.staffWrap}>
      <div ref={ref} className={s.staff} />
      {notes.length === 0 && <p className={s.staffHint}>{emptyHint}</p>}
      {failed && <p className={s.small}>{label}</p>}
    </div>
  )
}
