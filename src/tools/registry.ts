import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { IconName } from '../components/ui/Icon'
import type { Strings } from '../i18n/ko'
import type { Tag } from './tags'

/**
 * ★ 툴 레지스트리. 사이트의 탭, 그룹, 툴 목록은 전부 여기서 나온다.
 *
 * 그룹 추가, 나누기:
 *   1) 아래 GROUPS에 한 줄 추가 (배열 순서 = 화면 순서)
 *   2) i18n 각 언어 파일의 groups.<id>에 이름 추가 (빠지면 타입 오류)
 *
 * 새 툴 추가:
 *   1) TOOL_LIST에 한 줄 추가 (status: 'soon'이면 "준비 중" 카드만 보인다)
 *      group에는 GROUPS의 id만 쓸 수 있고, tags에는 tags.ts의 태그만 쓸 수 있다 (아니면 타입 오류)
 *   2) i18n 각 언어 파일의 tools.<id>에 이름, 설명 추가
 *   3) 구현하면 status를 'ready'로 바꾸고 Component에 lazy(() => import(...))로 연결
 *
 * 소속 탭(train/tools)은 그룹에서 정해진다. 주소는 /{탭}/{툴 id}이고 그룹은 주소에 들어가지 않는다
 * (그룹을 옮겨도 기존 링크가 깨지지 않는다).
 *
 * Component는 React.lazy + 동적 import라서 툴마다 별도의 JS 파일(청크)로 나뉘고,
 * 사용자가 그 툴을 열 때만 내려받는다. 첫 화면 번들에는 포함되지 않는다.
 */

export type ToolCategory = 'train' | 'tools'
export type ToolStatus = 'ready' | 'soon'

interface GroupDef {
  id: string
  tab: ToolCategory
  icon: IconName
}

/** 그룹 정의. 배열 순서가 화면 순서. 이름은 i18n의 groups.<id> */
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
  /** 주 소속 그룹 (목록에 표시되는 위치) */
  group: GroupId
  status: ToolStatus
  icon: IconName
  /** 검색용 태그 (한국어, 번역은 tags.ts) */
  tags: readonly Tag[]
  Component?: LazyExoticComponent<ComponentType>
  /**
   * 툴 안의 하위 주소 (/{탭}/{툴 id}/{하위}). 예: 메트로놈의 'poly', 'sequence'.
   * 여기에 없는 하위 주소는 "존재하지 않는 툴"로 처리한다. 화면은 툴 컴포넌트가 useParams()['*']로 나눈다.
   * ready가 false면 "준비 중" 화면이라 검색엔진 색인에서 뺀다 (noindex, sitemap 제외).
   */
  subpaths?: readonly { id: string; ready: boolean }[]
}

export interface ToolEntry extends ToolDef {
  /** 소속 탭. 그룹에서 자동으로 정해진다 */
  category: ToolCategory
}

const TOOL_LIST: readonly ToolDef[] = [
  // ── 훈련 · 음악 ─────────────────────────────────
  { id: 'absolute-pitch', group: 'ear-music', status: 'soon', icon: 'note', tags: ['음감', '피아노', '청음'] },
  { id: 'interval-chord', group: 'ear-music', status: 'soon', icon: 'interval', tags: ['상대음감', '인터벌', '화성', '청음'] },
  { id: 'timbre', group: 'ear-music', status: 'soon', icon: 'timbre', tags: ['음색', '오케스트레이션', '청음'] },

  // ── 훈련 · 음향 ─────────────────────────────────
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
  { id: 'eq-band', group: 'ear-audio', status: 'soon', icon: 'eq', tags: ['주파수', 'EQ', '믹싱', '청음'] },
  { id: 'loudness-diff', group: 'ear-audio', status: 'soon', icon: 'level', tags: ['레벨', 'dB', '믹싱', '청음'] },

  // ── 도구 · 작편곡 ───────────────────────────────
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
  { id: 'chord-finder', group: 'compose', status: 'soon', icon: 'chord', tags: ['화성', '코드', 'MIDI'] },
  { id: 'scale-finder', group: 'compose', status: 'soon', icon: 'scale', tags: ['화성', '스케일', '모드', '이론'] },
  { id: 'voice-leading', group: 'compose', status: 'soon', icon: 'voices', tags: ['화성', '4성부', '병행5도', '이론'] },
  { id: 'hit-point', group: 'compose', status: 'soon', icon: 'target', tags: ['템포', '영상음악', '타임코드', '싱크'] },

  // ── 도구 · 악기 ─────────────────────────────────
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

  // ── 도구 · 믹싱/음향 ────────────────────────────
  { id: 'bpm-ms', group: 'mixing', status: 'soon', icon: 'clock', tags: ['템포', '딜레이', '리버브', '믹싱'] },
  { id: 'freq-note', group: 'mixing', status: 'soon', icon: 'convert', tags: ['주파수', '음이름', 'MIDI', '튜닝', '작편곡'] },
  { id: 'loudness-meter', group: 'mixing', status: 'soon', icon: 'meter', tags: ['LUFS', '마스터링', '레벨'] },
  { id: 'ab-compare', group: 'mixing', status: 'soon', icon: 'compare', tags: ['레퍼런스', '믹싱', '마스터링'] },
  { id: 'phase-check', group: 'mixing', status: 'soon', icon: 'phase', tags: ['위상', '스테레오', '모노', '믹싱'] },
  { id: 'room-modes', group: 'mixing', status: 'soon', icon: 'room', tags: ['룸 어쿠스틱', '모니터링', '저음'] },
]

const GROUP_TAB = Object.fromEntries(GROUPS.map((g) => [g.id, g.tab])) as Record<GroupId, ToolCategory>

export const TOOLS: readonly ToolEntry[] = TOOL_LIST.map((t) => ({ ...t, category: GROUP_TAB[t.group] }))

/** 첫 화면에 보여 줄 툴 (자주 쓸 만한 것). 탭별로 나뉘어 이 순서대로 표시된다 */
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

/** 탭의 그룹 목록 (툴이 하나도 없는 그룹은 뺀다) */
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

/** 주소의 하위 경로('poly/' 등)를 정리한다. 툴에 없는 하위 주소면 null */
export function toolSubpath(tool: ToolEntry, splat: string | undefined): string | null {
  const sub = (splat ?? '').replace(/^\/+|\/+$/g, '')
  if (!sub) return ''
  return tool.subpaths?.some((p) => p.id === sub) ? sub : null
}

export function toolPath(t: Pick<ToolEntry, 'category' | 'id'>): string {
  return `/${t.category}/${t.id}`
}

/** 레지스트리의 툴 이름, 설명 문구 (현재 언어 사전에서) */
export function toolText(strings: Strings, id: string): { name: string; desc: string } {
  const all = strings.tools as Record<string, { name: string; desc: string } | undefined>
  return all[id] ?? { name: id, desc: '' }
}
