import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { IconName } from '../components/ui/Icon'
import type { Strings } from '../i18n/ko'
import type { Tag } from './tags'

export type ToolCategory = 'train' | 'tools'
export type ToolStatus = 'ready' | 'soon'

interface GroupDef {
  id: string
  tab: ToolCategory
  icon: IconName
}

export const GROUPS = [
  { id: 'ear-music', tab: 'train', icon: 'note' },
  { id: 'ear-audio', tab: 'train', icon: 'headphones' },
  { id: 'compose', tab: 'tools', icon: 'score' },
  { id: 'instrument', tab: 'tools', icon: 'fork' },
  { id: 'mixing', tab: 'tools', icon: 'fader' },
] as const satisfies readonly GroupDef[]

export type GroupId = (typeof GROUPS)[number]['id']
export type Group = (typeof GROUPS)[number]

interface ToolDef {
  id: string
  group: GroupId
  status: ToolStatus
  icon: IconName
  tags: readonly Tag[]
  Component?: LazyExoticComponent<ComponentType>
  subpaths?: readonly { id: string; ready: boolean }[]
}

export interface ToolEntry extends ToolDef {
  category: ToolCategory
}

const TOOL_LIST: readonly ToolDef[] = [
  {
    id: 'absolute-pitch',
    group: 'ear-music',
    status: 'ready',
    icon: 'note',
    tags: ['음감', '피아노', '사인파', '청음'],
    Component: lazy(() => import('./train/absolute-pitch/AbsolutePitchTool')),
  },
  {
    id: 'absolute-pitch-poly',
    group: 'ear-music',
    status: 'ready',
    icon: 'triad',
    tags: ['음감', '피아노', '청음'],
    Component: lazy(() => import('./train/absolute-pitch-poly/AbsolutePitchPolyTool')),
  },
  {
    id: 'interval-chord',
    group: 'ear-music',
    status: 'ready',
    icon: 'interval',
    tags: ['상대음감', '인터벌', '화성', '청음'],
    Component: lazy(() => import('./train/interval-chord/IntervalChordTool')),
    subpaths: [{ id: 'chord', ready: true }],
  },
  { id: 'timbre', group: 'ear-music', status: 'soon', icon: 'timbre', tags: ['음색', '오케스트레이션', '청음'] },

  {
    id: 'frequency',
    group: 'ear-audio',
    status: 'ready',
    icon: 'sine',
    tags: ['주파수', 'EQ', '청음'],
    Component: lazy(() => import('./train/frequency/FrequencyTool')),
  },
  {
    id: 'panning',
    group: 'ear-audio',
    status: 'ready',
    icon: 'pan',
    tags: ['스테레오', '팬', '청음'],
    Component: lazy(() => import('./train/panning/PanningTool')),
  },
  {
    id: 'eq-band',
    group: 'ear-audio',
    status: 'ready',
    icon: 'eq',
    tags: ['주파수', 'EQ', '믹싱', '청음'],
    Component: lazy(() => import('./train/eq-band/EqBandTool')),
  },
  {
    id: 'loudness-diff',
    group: 'ear-audio',
    status: 'ready',
    icon: 'level',
    tags: ['음량', '게인', 'dB', 'A/B 비교', '핑크노이즈', '믹싱', '청음'],
    Component: lazy(() => import('./train/loudness-diff/LoudnessDiffTool')),
  },

  {
    id: 'metronome',
    group: 'compose',
    status: 'ready',
    icon: 'tempo',
    tags: ['템포', '박자', '연습', '변박', '폴리리듬'],
    Component: lazy(() => import('./tools/metronome/MetronomeTool')),
    subpaths: [
      { id: 'poly', ready: true },
      { id: 'sequence', ready: true },
    ],
  },
  {
    id: 'chord-finder',
    group: 'compose',
    status: 'ready',
    icon: 'chord',
    tags: ['화성', '코드', 'MIDI'],
    Component: lazy(() => import('./tools/chord-finder/ChordFinderTool')),
  },
  {
    id: 'scale-finder',
    group: 'compose',
    status: 'ready',
    icon: 'scale',
    tags: ['스케일', '음계', '모드', '선법', '펜타토닉', '블루스', '재즈', '요나누키', '국악', '평조', '계면조', '화성', '이론'],
    Component: lazy(() => import('./tools/scale-finder/ScaleFinderTool')),
    subpaths: [{ id: 'dictionary', ready: true }],
  },
  { id: 'voice-leading', group: 'compose', status: 'soon', icon: 'voices', tags: ['화성', '4성부', '병행5도', '이론'] },
  {
    id: 'hit-point',
    group: 'compose',
    status: 'ready',
    icon: 'target',
    tags: ['템포', '영상음악', '타임코드', '싱크'],
    Component: lazy(() => import('./tools/hit-point/HitPointTool')),
  },

  { id: 'instrument-range', group: 'instrument', status: 'soon', icon: 'range', tags: ['음역', '이조', '오케스트레이션'] },
  {
    id: 'string-position',
    group: 'instrument',
    status: 'soon',
    icon: 'strings',
    tags: ['현악기', '바이올린', '첼로', '중음', '오케스트레이션'],
  },
  { id: 'wind-fingering', group: 'instrument', status: 'soon', icon: 'wind', tags: ['관악기', '목관', '금관', '운지', '오케스트레이션'] },
  { id: 'tuner', group: 'instrument', status: 'soon', icon: 'tuner', tags: ['음정', '튜닝', '마이크'] },

  {
    id: 'bpm-ms',
    group: 'mixing',
    status: 'ready',
    icon: 'clock',
    tags: ['템포', '딜레이', '리버브', '믹싱'],
    Component: lazy(() => import('./tools/bpm-ms/BpmMsTool')),
  },
  {
    id: 'freq-note',
    group: 'mixing',
    status: 'ready',
    icon: 'convert',
    tags: ['주파수', '음이름', 'MIDI', '튜닝', '작편곡'],
    Component: lazy(() => import('./tools/freq-note/FreqNoteTool')),
  },
  { id: 'loudness-meter', group: 'mixing', status: 'soon', icon: 'meter', tags: ['LUFS', '마스터링', '레벨'] },
  { id: 'ab-compare', group: 'mixing', status: 'soon', icon: 'compare', tags: ['레퍼런스', '믹싱', '마스터링'] },
  { id: 'phase-check', group: 'mixing', status: 'soon', icon: 'phase', tags: ['위상', '스테레오', '모노', '믹싱'] },
  { id: 'room-modes', group: 'mixing', status: 'soon', icon: 'room', tags: ['룸 어쿠스틱', '모니터링', '저음'] },
]

const GROUP_TAB = Object.fromEntries(GROUPS.map((g) => [g.id, g.tab])) as Record<GroupId, ToolCategory>

export const TOOLS: readonly ToolEntry[] = TOOL_LIST.map((t) => ({ ...t, category: GROUP_TAB[t.group] }))

export const FEATURED: readonly string[] = ['absolute-pitch', 'frequency', 'eq-band', 'metronome', 'chord-finder', 'tuner']

export const CATEGORIES: readonly ToolCategory[] = ['train', 'tools']

export function isCategory(v: string | undefined): v is ToolCategory {
  return v === 'train' || v === 'tools'
}

export function toolsIn(category: ToolCategory): ToolEntry[] {
  return TOOLS.filter((t) => t.category === category)
}

export function toolsInGroup(group: GroupId): ToolEntry[] {
  return TOOLS.filter((t) => t.group === group)
}

export function groupsIn(category: ToolCategory): Group[] {
  return GROUPS.filter((g) => g.tab === category && TOOLS.some((t) => t.group === g.id))
}

export function featuredIn(category: ToolCategory): ToolEntry[] {
  return FEATURED.map((id) => TOOLS.find((t) => t.id === id)).filter(
    (t): t is ToolEntry => t !== undefined && t.category === category,
  )
}

export function findTool(category: string | undefined, id: string | undefined): ToolEntry | undefined {
  return TOOLS.find((t) => t.category === category && t.id === id)
}

export function toolSubpath(tool: ToolEntry, splat: string | undefined): string | null {
  const sub = (splat ?? '').replace(/^\/+|\/+$/g, '')
  if (!sub) return ''
  return tool.subpaths?.some((p) => p.id === sub) ? sub : null
}

export function toolPath(t: Pick<ToolEntry, 'category' | 'id'>): string {
  return `/${t.category}/${t.id}`
}

export function toolText(strings: Strings, id: string): { name: string; desc: string } {
  const all = strings.tools as Record<string, { name: string; desc: string } | undefined>
  return all[id] ?? { name: id, desc: '' }
}
