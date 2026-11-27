import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { IconName } from '../components/ui/Icon'
import type { Strings } from '../i18n/ko'

/**
 * ★ 툴 레지스트리. 사이트의 툴 목록은 전부 여기서 나온다.
 *
 * 새 툴 추가 방법:
 *   1) 아래 배열에 한 줄 추가 (status: 'soon'이면 카드만 보인다)
 *   2) 구현하면 status를 'ready'로 바꾸고 Component에 lazy(() => import(...))로 연결
 *   3) i18n/ko.ts의 tools.<id>에 이름·설명 추가
 *
 * Component는 React.lazy + 동적 import라서 툴마다 별도의 JS 파일(청크)로 나뉘고,
 * 사용자가 그 툴을 열 때만 내려받는다. 첫 화면 번들에는 포함되지 않는다.
 */

export type ToolCategory = 'train' | 'tools'
export type ToolStatus = 'ready' | 'soon'

export interface ToolEntry {
  id: string
  category: ToolCategory
  status: ToolStatus
  icon: IconName
  Component?: LazyExoticComponent<ComponentType>
}

export const TOOLS: readonly ToolEntry[] = [
  // ── 훈련 ─────────────────────────────────────────
  { id: 'frequency', category: 'train', status: 'ready', icon: 'sine', Component: lazy(() => import('./train/frequency/FrequencyTool')) },
  { id: 'panning', category: 'train', status: 'ready', icon: 'pan', Component: lazy(() => import('./train/panning/PanningTool')) },
  { id: 'absolute-pitch', category: 'train', status: 'soon', icon: 'note' },
  { id: 'timbre', category: 'train', status: 'soon', icon: 'timbre' },
  { id: 'eq-band', category: 'train', status: 'soon', icon: 'eq' },
  { id: 'loudness-diff', category: 'train', status: 'soon', icon: 'level' },

  // ── 도구 ─────────────────────────────────────────
  { id: 'string-position', category: 'tools', status: 'soon', icon: 'strings' },
  { id: 'wind-fingering', category: 'tools', status: 'soon', icon: 'wind' },
  { id: 'instrument-range', category: 'tools', status: 'soon', icon: 'range' },
  { id: 'chord-finder', category: 'tools', status: 'soon', icon: 'chord' },
  { id: 'bpm-ms', category: 'tools', status: 'soon', icon: 'tempo' },
  { id: 'freq-note', category: 'tools', status: 'soon', icon: 'convert' },
  { id: 'loudness-meter', category: 'tools', status: 'soon', icon: 'meter' },
]

export function toolsIn(category: ToolCategory): ToolEntry[] {
  return TOOLS.filter((t) => t.category === category)
}

export function findTool(category: string | undefined, id: string | undefined): ToolEntry | undefined {
  return TOOLS.find((t) => t.category === category && t.id === id)
}

export function toolPath(t: Pick<ToolEntry, 'category' | 'id'>): string {
  return `/${t.category}/${t.id}`
}

export const CATEGORIES: readonly ToolCategory[] = ['train', 'tools']

export function isCategory(v: string | undefined): v is ToolCategory {
  return v === 'train' || v === 'tools'
}

/** 레지스트리의 툴 이름, 설명 문구 (현재 언어 사전에서) */
export function toolText(strings: Strings, id: string): { name: string; desc: string } {
  const all = strings.tools as Record<string, { name: string; desc: string } | undefined>
  return all[id] ?? { name: id, desc: '' }
}
