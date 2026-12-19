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
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5',
  score: 'M2 6h20M2 10h20M2 14h20M2 18h20M16 17V3l4 2',
  fork: 'M9 2v8a3 3 0 0 0 6 0V2M12 13v6M9 22h6M12 19v3',
  fader: 'M6 3v18M12 3v18M18 3v18M4 13h4v4H4zM10 6h4v4h-4zM16 10h4v4h-4z',
  interval: 'M8 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM8 19V6M22 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM22 13V3M8 6l14-3',
  scale: 'M3 20h4v-4h4v-4h4V8h4V4h2',
  voices: 'M3 5c4 0 6 2 9 2s5-2 9-2M3 10c4 0 6 1 9 1s5 1 9 1M3 15c4 0 6-1 9-1s5 2 9 2M3 20h18',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 1v4M12 19v4M1 12h4M19 12h4',
  tuner: 'M3 18a9 9 0 0 1 18 0M12 18V8M7.5 10.2l1 1.5M16.5 10.2l-1 1.5M3 18h18',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  compare: 'M2 19 6 5l4 14M3.5 14h5M14 5h4a3.5 3.5 0 0 1 0 7h-4zM14 12h5a3.5 3.5 0 0 1 0 7h-5zM14 5v14',
  phase: 'M2 12c2.5-7 5-7 7.5 0s5 7 7.5 0 3.5-5 5-3M2 12c2.5 7 5 7 7.5 0s5-7 7.5 0 3.5 5 5 3',
  room: 'M3 4h18v16H3zM3 12c3-5 6-5 9 0s6 5 9 0',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  volume: 'M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14',
  mute: 'M11 5 6 9H2v6h4l5 4zM23 9l-6 6M17 9l6 6',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M18 6 6 18M6 6l12 12',
  external: 'M7 17 17 7M8 7h9v9',
  play: 'M7 4v16l13-8z',
  stop: 'M6 6h12v12H6z',
  minus: 'M5 12h14',
  plus: 'M12 5v14M5 12h14',
  chevronDown: 'M6 9l6 6 6-6',
  display: 'M3 4h18v12H3zM8 20h8M12 16v4',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  keyboard: 'M2 6h20v12H2zM6 10h1M10 10h1M14 10h1M18 10h1M7 14h10',
  arrowUp: 'M12 19V5M6 11l6-6 6 6',
  arrowDown: 'M12 5v14M6 13l6 6 6-6',
  copy: 'M8 8h12v12H8zM4 16V4h12',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  replay: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  arrowLeft: 'M19 12H5M11 18l-6-6 6-6',
  check: 'M4 12.5 9.5 18 20 6',
  cross: 'M6 6l12 12M18 6 6 18',
  headphones: 'M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1v-7h3zM3 19a2 2 0 0 0 2 2h1v-7H3z',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
  alert: 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01',
  settings: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4',
  triangle: 'M12 4 21.5 20h-19z',
  triad: 'M6 18.5a3 2 0 1 0 6 0a3 2 0 1 0-6 0zM6 14a3 2 0 1 0 6 0a3 2 0 1 0-6 0zM6 9.5a3 2 0 1 0 6 0a3 2 0 1 0-6 0zM12 18.5V3',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
} as const

export type IconName = keyof typeof PATHS

interface IconProps {
  name: IconName
  size?: number
  strokeWidth?: number
  className?: string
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
