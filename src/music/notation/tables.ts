import type { Letter } from '../pitch'

export interface Affix {
  text: string
  acc: number
}

export interface NameSystem {
  id: string
  kind: 'name'
  entries: readonly { text: string; letter: Letter; acc: number }[]
  prefixes?: readonly Affix[]
  suffixes?: readonly Affix[]
  german?: boolean
}

export interface SolfegeSystem {
  id: string
  kind: 'solfege'
  entries: readonly { text: string; degree: number }[]
  suffixes: readonly Affix[]
}

export type NotationSystem = NameSystem | SolfegeSystem

export const SYMBOL_SUFFIXES: readonly Affix[] = [
  { text: '##', acc: 2 },
  { text: '♯♯', acc: 2 },
  { text: '𝄪', acc: 2 },
  { text: 'bb', acc: -2 },
  { text: '♭♭', acc: -2 },
  { text: '𝄫', acc: -2 },
  { text: '#', acc: 1 },
  { text: '♯', acc: 1 },
  { text: 'b', acc: -1 },
  { text: '♭', acc: -1 },
]

export const WORD_SUFFIXES: readonly Affix[] = [
  { text: 'diesis', acc: 1 },
  { text: 'bemolle', acc: -1 },
  { text: 'dièse', acc: 1 },
  { text: 'diese', acc: 1 },
  { text: 'bémol', acc: -1 },
  { text: 'bemol', acc: -1 },
]

const L = (text: string, letter: Letter, acc = 0) => ({ text, letter, acc })

export const ENGLISH: NameSystem = {
  id: 'english',
  kind: 'name',
  entries: [L('c', 'C'), L('d', 'D'), L('e', 'E'), L('f', 'F'), L('g', 'G'), L('a', 'A'), L('b', 'B')],
  suffixes: SYMBOL_SUFFIXES,
}

export const GERMAN: NameSystem = {
  id: 'german',
  kind: 'name',
  german: true,
  entries: [
    L('c', 'C'),
    L('cis', 'C', 1),
    L('cisis', 'C', 2),
    L('ces', 'C', -1),
    L('ceses', 'C', -2),
    L('d', 'D'),
    L('dis', 'D', 1),
    L('disis', 'D', 2),
    L('des', 'D', -1),
    L('deses', 'D', -2),
    L('e', 'E'),
    L('eis', 'E', 1),
    L('eisis', 'E', 2),
    L('es', 'E', -1),
    L('eses', 'E', -2),
    L('f', 'F'),
    L('fis', 'F', 1),
    L('fisis', 'F', 2),
    L('fes', 'F', -1),
    L('feses', 'F', -2),
    L('g', 'G'),
    L('gis', 'G', 1),
    L('gisis', 'G', 2),
    L('ges', 'G', -1),
    L('geses', 'G', -2),
    L('a', 'A'),
    L('ais', 'A', 1),
    L('aisis', 'A', 2),
    L('as', 'A', -1),
    L('ases', 'A', -2),
    L('h', 'B'),
    L('his', 'B', 1),
    L('hisis', 'B', 2),
    L('b', 'B', -1),
    L('bes', 'B', -2),
  ],
}

export const KOREAN_NAMES: NameSystem = {
  id: 'korean-names',
  kind: 'name',
  entries: [L('다', 'C'), L('라', 'D'), L('마', 'E'), L('바', 'F'), L('사', 'G'), L('가', 'A'), L('나', 'B')],
  prefixes: [
    { text: '겹올림', acc: 2 },
    { text: '겹내림', acc: -2 },
    { text: '올림', acc: 1 },
    { text: '내림', acc: -1 },
  ],
}

export const JAPANESE_NAMES: NameSystem = {
  id: 'japanese-names',
  kind: 'name',
  entries: [L('ハ', 'C'), L('ニ', 'D'), L('ホ', 'E'), L('ヘ', 'F'), L('ト', 'G'), L('イ', 'A'), L('ロ', 'B')],
  prefixes: [
    { text: '重嬰', acc: 2 },
    { text: '重変', acc: -2 },
    { text: '嬰', acc: 1 },
    { text: '変', acc: -1 },
  ],
}

const D = (text: string, degree: number) => ({ text, degree })

export const LATIN_SOLFEGE: SolfegeSystem = {
  id: 'latin-solfege',
  kind: 'solfege',
  entries: [D('do', 0), D('re', 1), D('ré', 1), D('mi', 2), D('fa', 3), D('sol', 4), D('so', 4), D('la', 5), D('si', 6), D('ti', 6)],
  suffixes: [...SYMBOL_SUFFIXES, ...WORD_SUFFIXES],
}

export const KOREAN_SOLFEGE: SolfegeSystem = {
  id: 'korean-solfege',
  kind: 'solfege',
  entries: [D('도', 0), D('레', 1), D('미', 2), D('파', 3), D('솔', 4), D('라', 5), D('시', 6)],
  suffixes: SYMBOL_SUFFIXES,
}

export const JAPANESE_SOLFEGE: SolfegeSystem = {
  id: 'japanese-solfege',
  kind: 'solfege',
  entries: [
    D('ド', 0),
    D('レ', 1),
    D('ミ', 2),
    D('ファ', 3),
    D('ソ', 4),
    D('ラ', 5),
    D('シ', 6),
    D('ど', 0),
    D('れ', 1),
    D('み', 2),
    D('ふぁ', 3),
    D('そ', 4),
    D('ら', 5),
    D('し', 6),
  ],
  suffixes: SYMBOL_SUFFIXES,
}

export const SYSTEMS: readonly NotationSystem[] = [
  GERMAN,
  ENGLISH,
  LATIN_SOLFEGE,
  KOREAN_NAMES,
  KOREAN_SOLFEGE,
  JAPANESE_NAMES,
  JAPANESE_SOLFEGE,
]

export const MAJOR_STEPS: readonly number[] = [0, 2, 4, 5, 7, 9, 11]
