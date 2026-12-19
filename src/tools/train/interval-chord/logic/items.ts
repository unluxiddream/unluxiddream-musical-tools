import type { Difficulty } from '../../../../quiz/types'

export type Mode = 'interval' | 'chord'

/**
 * 답 하나. semis: 근음에서 각 음까지 반음 수 (근음 0 포함, 낮은 음부터),
 * steps: 같은 음까지 글자 수 (철자용. 3도 = 2)
 */
export interface Item {
  id: string
  semis: readonly number[]
  steps: readonly number[]
  /** 답 키 (KeyboardEvent.code)와 화면 표시 */
  code: string
  key: string
}

/** 화면에서 버튼을 묶는 줄. 키보드 줄과 같다 */
export interface ItemGroup {
  id: string
  items: readonly Item[]
}

const KEY_ROWS = {
  digits: [
    ['Digit1', '1'],
    ['Digit2', '2'],
    ['Digit3', '3'],
    ['Digit4', '4'],
    ['Digit5', '5'],
    ['Digit6', '6'],
    ['Digit7', '7'],
    ['Digit8', '8'],
    ['Digit9', '9'],
    ['Digit0', '0'],
    ['Minus', '-'],
    ['Equal', '='],
  ],
  top: [
    ['KeyQ', 'Q'],
    ['KeyW', 'W'],
    ['KeyE', 'E'],
    ['KeyR', 'R'],
    ['KeyT', 'T'],
    ['KeyY', 'Y'],
    ['KeyU', 'U'],
    ['KeyI', 'I'],
    ['KeyO', 'O'],
    ['KeyP', 'P'],
    ['BracketLeft', '['],
    ['BracketRight', ']'],
  ],
  home: [
    ['KeyA', 'A'],
    ['KeyS', 'S'],
    ['KeyD', 'D'],
    ['KeyF', 'F'],
    ['KeyG', 'G'],
    ['KeyH', 'H'],
    ['KeyJ', 'J'],
    ['KeyK', 'K'],
    ['KeyL', 'L'],
    ['Semicolon', ';'],
  ],
  bottom: [
    ['KeyZ', 'Z'],
    ['KeyX', 'X'],
    ['KeyC', 'C'],
    ['KeyV', 'V'],
    ['KeyB', 'B'],
    ['KeyN', 'N'],
    ['KeyM', 'M'],
    ['Comma', ','],
    ['Period', '.'],
    ['Slash', '/'],
  ],
} as const

type Def = readonly [id: string, semis: readonly number[], steps: readonly number[]]

function group(id: string, row: keyof typeof KEY_ROWS, defs: readonly Def[]): ItemGroup {
  const keys = KEY_ROWS[row]
  if (defs.length > keys.length) throw new Error(`too many items in ${id}`)
  return {
    id,
    items: defs.map(([itemId, semis, steps], i) => ({
      id: itemId,
      semis,
      steps,
      code: keys[i][0],
      key: keys[i][1],
    })),
  }
}

/** 음정: 근음과 위 음 (id = 반음 수). 트라이톤은 증4도로 적는다 */
const iv = (semi: number, step: number): Def => [String(semi), [0, semi], [0, step]]
const SIMPLE_STEPS = [1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7]

export const INTERVAL_GROUPS: readonly ItemGroup[] = [
  group(
    'simple',
    'digits',
    SIMPLE_STEPS.map((st, i) => iv(i + 1, st)),
  ),
  group(
    'compound',
    'top',
    SIMPLE_STEPS.map((st, i) => iv(i + 13, st + 7)),
  ),
]

/** 코드: 기본형 밀집 배치. id는 코드 판별기 표기(suffix)와 같은 이름 */
const ch = (id: string, semis: number[], steps: number[]): Def => [id, semis, steps]

export const CHORD_GROUPS: readonly ItemGroup[] = [
  group('triad', 'top', [ch('maj', [0, 4, 7], [0, 2, 4]), ch('min', [0, 3, 7], [0, 2, 4]), ch('dim', [0, 3, 6], [0, 2, 4]), ch('aug', [0, 4, 8], [0, 2, 4])]),
  group('seventh', 'home', [
    ch('M7', [0, 4, 7, 11], [0, 2, 4, 6]),
    ch('7', [0, 4, 7, 10], [0, 2, 4, 6]),
    ch('m7', [0, 3, 7, 10], [0, 2, 4, 6]),
    ch('m7b5', [0, 3, 6, 10], [0, 2, 4, 6]),
    ch('dim7', [0, 3, 6, 9], [0, 2, 4, 6]),
    ch('mM7', [0, 3, 7, 11], [0, 2, 4, 6]),
  ]),
  group('extended', 'bottom', [
    ch('6', [0, 4, 7, 9], [0, 2, 4, 5]),
    ch('m6', [0, 3, 7, 9], [0, 2, 4, 5]),
    ch('sus2', [0, 2, 7], [0, 1, 4]),
    ch('sus4', [0, 5, 7], [0, 3, 4]),
    ch('add9', [0, 4, 7, 14], [0, 2, 4, 8]),
    ch('9', [0, 4, 7, 10, 14], [0, 2, 4, 6, 8]),
    ch('M9', [0, 4, 7, 11, 14], [0, 2, 4, 6, 8]),
    ch('m9', [0, 3, 7, 10, 14], [0, 2, 4, 6, 8]),
    ch('7(♭9)', [0, 4, 7, 10, 13], [0, 2, 4, 6, 8]),
    ch('7(#9)', [0, 4, 7, 10, 15], [0, 2, 4, 6, 8]),
  ]),
]

export const GROUPS: Record<Mode, readonly ItemGroup[]> = {
  interval: INTERVAL_GROUPS,
  chord: CHORD_GROUPS,
}

export const ITEMS: Record<Mode, readonly Item[]> = {
  interval: INTERVAL_GROUPS.flatMap((g) => g.items),
  chord: CHORD_GROUPS.flatMap((g) => g.items),
}

export function itemOf(mode: Mode, id: string): Item {
  const it = ITEMS[mode].find((x) => x.id === id)
  if (!it) throw new Error(`unknown ${mode} item ${id}`)
  return it
}

const ivIds = (semis: readonly number[]) => semis.map(String)

/** 난이도별 출제 범위 (답 버튼은 늘 전체를 보여 준다) */
export const POOLS: Record<Mode, Record<Difficulty, readonly string[]>> = {
  interval: {
    1: ivIds([3, 4, 5, 7, 8, 9, 12]), // 협화음정
    2: ivIds(Array.from({ length: 12 }, (_, i) => i + 1)), // 단순음정
    3: ivIds(Array.from({ length: 16 }, (_, i) => i + 1)), // 장10도까지
    4: ivIds(Array.from({ length: 19 }, (_, i) => i + 1)), // 완전12도까지
    5: ivIds(Array.from({ length: 24 }, (_, i) => i + 1)), // 완전15도까지
  },
  chord: {
    1: ['maj', 'min'],
    2: ['maj', 'min', 'dim', 'aug'],
    3: [...CHORD_GROUPS[0].items, ...CHORD_GROUPS[1].items].map((x) => x.id),
    4: [...CHORD_GROUPS[0].items, ...CHORD_GROUPS[1].items, ...CHORD_GROUPS[2].items.slice(0, 8)].map((x) => x.id),
    5: CHORD_GROUPS.flatMap((g) => g.items).map((x) => x.id),
  },
}

/** 근음 범위 (MIDI). C3~C5 */
export const ROOT_LO = 48
export const ROOT_HI = 72
/** 맨 위 음이 이보다 높아지지 않게 근음 범위를 줄인다 (C6) */
export const TOP_LIMIT = 84

/** 화면에 보일 답: 그 난이도에서 나오는 답만 (단축키는 그대로). 빈 묶음은 뺀다 */
export function visibleGroups(mode: Mode, difficulty: Difficulty): readonly ItemGroup[] {
  const pool = POOLS[mode][difficulty]
  return GROUPS[mode].map((g) => ({ ...g, items: g.items.filter((it) => pool.includes(it.id)) })).filter((g) => g.items.length > 0)
}
