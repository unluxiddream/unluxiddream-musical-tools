/** 선 아이콘 모음 (24×24, stroke 기반, currentColor). 외부 아이콘 라이브러리 없이 직접 그렸다. */
const PATHS = {
  sine: 'M2 12c2.5-7 5-7 7.5 0s5 7 7.5 0 4-5 5-3',
  pan: 'M3 12h18M12 7v10M5 9l-3 3 3 3M19 9l3 3-3 3',
  note: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  timbre: 'M2 12h2l2-6 3 12 3-14 3 16 3-10 2 4h2',
  eq: 'M5 4v16M12 4v16M19 4v16M3 14h4M10 8h4M17 16h4',
  level: 'M4 20V14M9 20V10M14 20V6M19 20V3',
  strings: 'M6 3v18M10 3v18M14 3v18M18 3v18M4 8h16M4 13h16',
  wind: 'M3 10h14a3 3 0 0 1 0 6H9M7 10V7M11 10V7M15 10V7',
  range: 'M4 12h16M4 8v8M20 8v8M8 10v4M12 9v6M16 10v4',
  chord: 'M4 5h16v14H4zM8 5v9M12 5v9M16 5v9',
  tempo: 'M8 21h8l-2-16h-4zM12 14l5-9M7 17h10',
  convert: 'M4 8h13l-3-3M20 16H7l3 3',
  meter: 'M4 18a8 8 0 1 1 16 0M12 18l4-6M4 18h16',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  volume: 'M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14',
  mute: 'M11 5 6 9H2v6h4l5 4zM23 9l-6 6M17 9l6 6',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M18 6 6 18M6 6l12 12',
  external: 'M7 17 17 7M8 7h9v9',
  play: 'M7 4v16l13-8z',
  replay: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  arrowLeft: 'M19 12H5M11 18l-6-6 6-6',
  check: 'M4 12.5 9.5 18 20 6',
  cross: 'M6 6l12 12M18 6 6 18',
  headphones: 'M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1v-7h3zM3 19a2 2 0 0 0 2 2h1v-7H3z',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
  alert: 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01',
  settings: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
} as const

export type IconName = keyof typeof PATHS

interface IconProps {
  name: IconName
  size?: number
  strokeWidth?: number
  className?: string
  /** 의미 있는 아이콘이면 label을 준다. 없으면 장식으로 숨긴다. */
  label?: string
}

export function Icon({ name, size = 20, strokeWidth = 1.75, className, label }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
