import { NOTE_VALUES, type NoteValue } from '../logic/tempo'

/**
 * 음표 기호 (SVG). 유니코드 음악 기호(𝅗𝅥 등)는 글꼴에 따라 깨져 보여서 직접 그린다.
 * 글자 크기에 맞춰 커지고, 색은 currentColor.
 */
export function NoteGlyph({ value, label, className }: { value: NoteValue; label?: string; className?: string }) {
  const base = value.replace('.', '') as 'half' | 'quarter' | 'eighth' | 'sixteenth'
  const dotted = value.endsWith('.')
  const flags = base === 'eighth' ? 1 : base === 'sixteenth' ? 2 : 0
  const w = dotted ? 24 : 18
  return (
    <svg
      viewBox={`0 0 ${w} 32`}
      width={`${(w / 32) * 1.25}em`}
      height="1.25em"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      style={{ display: 'inline-block', verticalAlign: '-0.25em', flex: 'none' }}
      data-value={NOTE_VALUES[value]}
    >
      {base === 'half' ? (
        <ellipse
          cx="7"
          cy="25.5"
          rx="5.4"
          ry="3.6"
          transform="rotate(-22 7 25.5)"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
      ) : (
        <ellipse cx="7" cy="25.5" rx="5.6" ry="3.9" transform="rotate(-22 7 25.5)" fill="currentColor" />
      )}
      <rect x="11.2" y="3" width="1.7" height="22" fill="currentColor" />
      {Array.from({ length: flags }, (_, i) => (
        <path
          key={i}
          d={`M12.9 ${3 + i * 5.5} c0.4 3.6 5.2 5.2 4.4 10.5 c-0.3-3.6-2.6-5-4.4-5.6 z`}
          fill="currentColor"
        />
      ))}
      {dotted && <circle cx="20.5" cy="25" r="1.9" fill="currentColor" />}
    </svg>
  )
}
