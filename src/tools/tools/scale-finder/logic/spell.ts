import { LETTER_PC, LETTERS, midiOf, mod12, pitchClass, type Letter, type PitchName, type SpelledPitch } from '../../../../music/pitch'
import type { ScaleDef } from '../data/scales'
import { degreesOf } from './formula'

/**
 * 철자 규칙
 * - 도수의 숫자가 글자를 정한다. 7음 음계는 그래서 A~G가 한 번씩 나온다. 겹임시표도 그대로 둔다.
 * - 5·6·8음 등 7음이 아닌 음계는 겹임시표가 나온 음만 같은 소리의 단순한 철자로 바꾼다.
 *   (G♭ 블루스의 ♭5 = D𝄫 → C) 바꿀 때는 원래 글자가 아니라 제자리음을 먼저, 없으면 원래 방향의 임시표.
 * - 찾기 모드에서는 입력한 철자가 있으면 그것을 쓴다.
 */

function accFor(letter: Letter, pc: number): number {
  let d = mod12(pc - LETTER_PC[letter])
  if (d > 6) d -= 12
  return d
}

function simplify(n: PitchName): PitchName {
  const pc = pitchClass(n)
  const natural = LETTERS.find((l) => LETTER_PC[l] === pc)
  if (natural) return { letter: natural, acc: 0 }
  const dir = n.acc < 0 ? -1 : 1
  const letter = LETTERS.find((l) => mod12(LETTER_PC[l] + dir) === pc)!
  return { letter, acc: dir }
}

export function spellScale(scale: ScaleDef, tonic: PitchName, typed?: ReadonlyMap<number, PitchName>): PitchName[] {
  const degrees = degreesOf(scale)
  const t = LETTERS.indexOf(tonic.letter)
  const tonicPc = pitchClass(tonic)
  const seven = degrees.length === 7
  return degrees.map((d) => {
    const pc = mod12(tonicPc + d.semi)
    const given = typed?.get(pc)
    if (given) return given
    if (d.step === 0 && d.acc === 0) return tonic
    const letter = LETTERS[(t + d.step) % 7]
    const n: PitchName = { letter, acc: accFor(letter, pc) }
    return !seven && Math.abs(n.acc) >= 2 ? simplify(n) : n
  })
}

/** 같은 음높이의 철자 후보 (임시표 하나까지) */
export function enharmonics(pc: number): PitchName[] {
  const out: PitchName[] = []
  for (const letter of LETTERS) for (const acc of [0, 1, -1]) if (mod12(LETTER_PC[letter] + acc) === mod12(pc)) out.push({ letter, acc })
  return out
}

/**
 * 철자가 정해지지 않은 으뜸음의 철자. 스케일 전체 임시표 개수가 적은 쪽,
 * 같으면 ♯ 쪽 (코드 판별기의 조 철자 규칙과 같음).
 */
export function autoTonic(scale: ScaleDef, pc: number): PitchName {
  const options = enharmonics(pc)
  const natural = options.find((o) => o.acc === 0)
  if (natural) return natural
  const cost = (o: PitchName) => spellScale(scale, o).reduce((sum, n) => sum + Math.abs(n.acc), 0)
  return options.map((o) => ({ o, c: cost(o) })).sort((a, b) => a.c - b.c || b.o.acc - a.o.acc)[0].o
}

/**
 * 오선보에 놓을 옥타브. 높은음자리표 하나로 덧줄이 적게 들도록
 * 으뜸음 글자가 C~F면 4옥타브, G~B면 3옥타브에서 시작한다. 마지막에 옥타브 위 으뜸음을 붙인다.
 */
export function placeScale(names: readonly PitchName[]): SpelledPitch[] {
  if (!names.length) return []
  const tonic = names[0]
  const startOct = LETTERS.indexOf(tonic.letter) <= 3 ? 4 : 3
  const base = midiOf({ ...tonic, octave: startOct })
  const out: SpelledPitch[] = []
  let prev = -Infinity
  for (const n of [...names, tonic]) {
    // 글자 순서가 아니라 실제 음높이로 올라가게 한다 (B♯, C♭ 같은 철자도 맞게)
    let oct = startOct - 1
    while (midiOf({ ...n, octave: oct }) <= prev || midiOf({ ...n, octave: oct }) < base) oct++
    const p = { ...n, octave: oct }
    out.push(p)
    prev = midiOf(p)
  }
  return out
}
