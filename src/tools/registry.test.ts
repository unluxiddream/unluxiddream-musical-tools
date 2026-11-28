import { describe, expect, it } from 'vitest'
import { DICTIONARIES, LANGS } from '../i18n'
import { FEATURED, featuredIn, findTool, GROUPS, groupsIn, TOOLS, toolSubpath } from './registry'

describe('registry', () => {
  it('툴 id가 겹치지 않는다', () => {
    expect(new Set(TOOLS.map((t) => t.id)).size).toBe(TOOLS.length)
  })

  it('소속 탭은 그룹에서 정해진다', () => {
    for (const t of TOOLS) expect(t.category).toBe(GROUPS.find((g) => g.id === t.group)!.tab)
  })

  it('그룹은 정의 순서대로, 툴이 있는 것만 나온다', () => {
    expect(groupsIn('train').map((g) => g.id)).toEqual(['ear-music', 'ear-audio'])
    expect(groupsIn('tools').map((g) => g.id)).toEqual(['compose', 'instrument', 'mixing'])
  })

  it('구현된 툴은 화면 컴포넌트가 연결되어 있다', () => {
    for (const t of TOOLS) expect(Boolean(t.Component)).toBe(t.status === 'ready')
  })

  it('첫 화면 툴은 모두 레지스트리에 있다', () => {
    for (const id of FEATURED) expect(TOOLS.some((t) => t.id === id)).toBe(true)
    expect(featuredIn('train').map((t) => t.id)).toEqual(['absolute-pitch', 'frequency', 'eq-band'])
    expect(featuredIn('tools').map((t) => t.id)).toEqual(['metronome', 'chord-finder', 'tuner'])
  })

  it('모든 언어에 툴 이름, 설명이 있다', () => {
    for (const lang of LANGS) {
      const tools = DICTIONARIES[lang].tools as Record<string, { name: string; desc: string } | undefined>
      for (const t of TOOLS) {
        expect(tools[t.id]?.name, `${lang}/${t.id}`).toBeTruthy()
        expect(tools[t.id]?.desc, `${lang}/${t.id}`).toBeTruthy()
      }
    }
  })

  it('하위 주소: 툴에 등록된 것만, 앞뒤 슬래시는 무시', () => {
    const m = findTool('tools', 'metronome')!
    expect(toolSubpath(m, undefined)).toBe('')
    expect(toolSubpath(m, 'poly/')).toBe('poly')
    expect(toolSubpath(m, 'sequence')).toBe('sequence')
    expect(toolSubpath(m, 'xyz')).toBeNull()
    expect(toolSubpath(findTool('train', 'frequency')!, 'poly')).toBeNull()
  })
})
