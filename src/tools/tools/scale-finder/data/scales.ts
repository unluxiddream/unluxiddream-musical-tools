/**
 * 스케일 목록. 새 스케일은 여기에 한 줄 추가하면 된다.
 *
 * formula: 장음계 기준 도수. b = ♭, # = ♯, bb = 𝄫. 1로 시작하고 오름차순.
 *   도수의 숫자가 철자의 글자를 정한다. (예: b3 → 으뜸음에서 3번째 글자에 ♭)
 * tier: 자주 쓰는 정도. 1 = 기본, 2 = 재즈·이론에서 자주, 3 = 지역·특수
 * modeOf: 다른 스케일의 n번째 선법일 때. "D 도리안 = C 장조의 2번째 선법" 표시에 쓴다.
 * noticeKey: 결과와 사전 화면에 붙일 안내 문구 (문구 파일 scaleFinder.notices의 키)
 *
 * "같은 공식(다른 이름)", "같은 음 구성(다른 선법)" 관계는 직접 적지 않는다. formula에서 자동으로 계산한다.
 * ja·zh 화면에서는 영어 이름을 보여 준다 (나중에 번역하면 name에 언어를 추가).
 */

export type ScaleGroup =
  | 'basic'
  | 'harmonicMinorModes'
  | 'melodicMinorModes'
  | 'pentaBlues'
  | 'symmetric'
  | 'bebop'
  | 'japanese'
  | 'world'
  | 'korean'

export const SCALE_GROUPS: readonly ScaleGroup[] = [
  'basic',
  'harmonicMinorModes',
  'melodicMinorModes',
  'pentaBlues',
  'symmetric',
  'bebop',
  'japanese',
  'world',
  'korean',
]

export type NoticeKey = 'melodicMinor' | 'enigmatic' | 'korean'

export interface ScaleDef {
  id: string
  group: ScaleGroup
  tier: 1 | 2 | 3
  formula: readonly string[]
  name: { ko: string; en: string }
  aliases?: { ko?: readonly string[]; en?: readonly string[] }
  modeOf?: { id: string; degree: number }
  noticeKey?: NoticeKey
  /** 사전 모드에만 (반음계는 모든 입력과 맞으므로 찾기 결과에서 뺀다) */
  dictionaryOnly?: boolean
  source?: string
}

const f = (s: string): readonly string[] => s.split(' ')

export const SCALES: readonly ScaleDef[] = [
  // ① 기본
  { id: 'major', group: 'basic', tier: 1, formula: f('1 2 3 4 5 6 7'), name: { ko: '장음계', en: 'Major' }, aliases: { ko: ['이오니안', '장조'], en: ['Ionian'] } },
  {
    id: 'natural-minor',
    group: 'basic',
    tier: 1,
    formula: f('1 2 b3 4 5 b6 b7'),
    name: { ko: '자연단음계', en: 'Natural Minor' },
    aliases: { ko: ['에올리안', '단조'], en: ['Aeolian', 'Minor'] },
    modeOf: { id: 'major', degree: 6 },
  },
  { id: 'harmonic-minor', group: 'basic', tier: 1, formula: f('1 2 b3 4 5 b6 7'), name: { ko: '화성단음계', en: 'Harmonic Minor' } },
  {
    id: 'melodic-minor',
    group: 'basic',
    tier: 1,
    formula: f('1 2 b3 4 5 6 7'),
    name: { ko: '가락단음계', en: 'Melodic Minor' },
    aliases: { ko: ['선율단음계', '재즈 마이너'], en: ['Jazz Minor', 'Ascending Melodic Minor'] },
    noticeKey: 'melodicMinor',
    source: '상행형 기준',
  },
  { id: 'dorian', group: 'basic', tier: 1, formula: f('1 2 b3 4 5 6 b7'), name: { ko: '도리안', en: 'Dorian' }, modeOf: { id: 'major', degree: 2 } },
  { id: 'phrygian', group: 'basic', tier: 1, formula: f('1 b2 b3 4 5 b6 b7'), name: { ko: '프리지안', en: 'Phrygian' }, modeOf: { id: 'major', degree: 3 } },
  { id: 'lydian', group: 'basic', tier: 1, formula: f('1 2 3 #4 5 6 7'), name: { ko: '리디안', en: 'Lydian' }, modeOf: { id: 'major', degree: 4 } },
  { id: 'mixolydian', group: 'basic', tier: 1, formula: f('1 2 3 4 5 6 b7'), name: { ko: '믹솔리디안', en: 'Mixolydian' }, modeOf: { id: 'major', degree: 5 } },
  { id: 'locrian', group: 'basic', tier: 1, formula: f('1 b2 b3 4 b5 b6 b7'), name: { ko: '로크리안', en: 'Locrian' }, modeOf: { id: 'major', degree: 7 } },

  // ② 화성단음계의 선법
  { id: 'locrian-nat6', group: 'harmonicMinorModes', tier: 2, formula: f('1 b2 b3 4 b5 6 b7'), name: { ko: '로크리안 ♮6', en: 'Locrian ♮6' }, modeOf: { id: 'harmonic-minor', degree: 2 } },
  {
    id: 'ionian-sharp5',
    group: 'harmonicMinorModes',
    tier: 2,
    formula: f('1 2 3 4 #5 6 7'),
    name: { ko: '이오니안 ♯5', en: 'Ionian ♯5' },
    aliases: { en: ['Ionian Augmented'] },
    modeOf: { id: 'harmonic-minor', degree: 3 },
  },
  {
    id: 'dorian-sharp4',
    group: 'harmonicMinorModes',
    tier: 2,
    formula: f('1 2 b3 #4 5 6 b7'),
    name: { ko: '도리안 ♯4', en: 'Dorian ♯4' },
    aliases: { ko: ['우크라이니안 도리안'], en: ['Ukrainian Dorian', 'Romanian Minor'] },
    modeOf: { id: 'harmonic-minor', degree: 4 },
  },
  {
    id: 'phrygian-dominant',
    group: 'harmonicMinorModes',
    tier: 2,
    formula: f('1 b2 3 4 5 b6 b7'),
    name: { ko: '프리지안 도미넌트', en: 'Phrygian Dominant' },
    aliases: { ko: ['스패니시 프리지안'], en: ['Spanish Phrygian', 'Freygish'] },
    modeOf: { id: 'harmonic-minor', degree: 5 },
  },
  { id: 'lydian-sharp2', group: 'harmonicMinorModes', tier: 2, formula: f('1 #2 3 #4 5 6 7'), name: { ko: '리디안 ♯2', en: 'Lydian ♯2' }, modeOf: { id: 'harmonic-minor', degree: 6 } },
  {
    id: 'ultralocrian',
    group: 'harmonicMinorModes',
    tier: 2,
    formula: f('1 b2 b3 b4 b5 b6 bb7'),
    name: { ko: '울트라로크리안', en: 'Ultralocrian' },
    aliases: { en: ['Superlocrian 𝄫7', 'Altered 𝄫7'] },
    modeOf: { id: 'harmonic-minor', degree: 7 },
  },

  // ② 가락단음계의 선법
  {
    id: 'dorian-b2',
    group: 'melodicMinorModes',
    tier: 2,
    formula: f('1 b2 b3 4 5 6 b7'),
    name: { ko: '도리안 ♭2', en: 'Dorian ♭2' },
    aliases: { ko: ['프리지안 ♮6'], en: ['Phrygian ♮6'] },
    modeOf: { id: 'melodic-minor', degree: 2 },
  },
  { id: 'lydian-augmented', group: 'melodicMinorModes', tier: 2, formula: f('1 2 3 #4 #5 6 7'), name: { ko: '리디안 오그멘티드', en: 'Lydian Augmented' }, modeOf: { id: 'melodic-minor', degree: 3 } },
  {
    id: 'lydian-dominant',
    group: 'melodicMinorModes',
    tier: 2,
    formula: f('1 2 3 #4 5 6 b7'),
    name: { ko: '리디안 도미넌트', en: 'Lydian Dominant' },
    aliases: { ko: ['오버톤 스케일', '리디안 ♭7'], en: ['Overtone', 'Acoustic', 'Lydian ♭7'] },
    modeOf: { id: 'melodic-minor', degree: 4 },
  },
  {
    id: 'mixolydian-b6',
    group: 'melodicMinorModes',
    tier: 2,
    formula: f('1 2 3 4 5 b6 b7'),
    name: { ko: '믹솔리디안 ♭6', en: 'Mixolydian ♭6' },
    aliases: { ko: ['에올리안 도미넌트'], en: ['Aeolian Dominant', 'Hindu'] },
    modeOf: { id: 'melodic-minor', degree: 5 },
  },
  {
    id: 'locrian-nat2',
    group: 'melodicMinorModes',
    tier: 2,
    formula: f('1 2 b3 4 b5 b6 b7'),
    name: { ko: '로크리안 ♮2', en: 'Locrian ♮2' },
    aliases: { ko: ['하프 디미니시드'], en: ['Half Diminished', 'Aeolian ♭5'] },
    modeOf: { id: 'melodic-minor', degree: 6 },
  },
  {
    id: 'altered',
    group: 'melodicMinorModes',
    tier: 2,
    formula: f('1 b2 b3 b4 b5 b6 b7'),
    name: { ko: '얼터드', en: 'Altered' },
    aliases: { ko: ['슈퍼로크리안'], en: ['Super Locrian', 'Diminished Whole Tone'] },
    modeOf: { id: 'melodic-minor', degree: 7 },
    source: '철자는 ♭4 기준 (재즈에서는 ♯9, 3으로 적기도 함)',
  },

  // ③ 펜타토닉·블루스
  { id: 'major-pentatonic', group: 'pentaBlues', tier: 1, formula: f('1 2 3 5 6'), name: { ko: '장 펜타토닉', en: 'Major Pentatonic' } },
  {
    id: 'minor-pentatonic',
    group: 'pentaBlues',
    tier: 1,
    formula: f('1 b3 4 5 b7'),
    name: { ko: '단 펜타토닉', en: 'Minor Pentatonic' },
    modeOf: { id: 'major-pentatonic', degree: 5 },
  },
  { id: 'minor-blues', group: 'pentaBlues', tier: 1, formula: f('1 b3 4 b5 5 b7'), name: { ko: '단 블루스', en: 'Minor Blues' }, aliases: { ko: ['블루스 스케일'], en: ['Blues'] } },
  { id: 'major-blues', group: 'pentaBlues', tier: 1, formula: f('1 2 b3 3 5 6'), name: { ko: '장 블루스', en: 'Major Blues' } },

  // ④ 대칭 음계
  { id: 'whole-tone', group: 'symmetric', tier: 2, formula: f('1 2 3 #4 #5 b7'), name: { ko: '온음음계', en: 'Whole Tone' } },
  {
    id: 'diminished-whole-half',
    group: 'symmetric',
    tier: 2,
    formula: f('1 2 b3 4 b5 b6 6 7'),
    name: { ko: '디미니시드 (온-반)', en: 'Diminished (Whole-Half)' },
    aliases: { ko: ['온-반 디미니시드'], en: ['Whole-Half Diminished'] },
  },
  {
    id: 'diminished-half-whole',
    group: 'symmetric',
    tier: 2,
    formula: f('1 b2 #2 3 #4 5 6 b7'),
    name: { ko: '디미니시드 (반-온)', en: 'Diminished (Half-Whole)' },
    aliases: { ko: ['반-온 디미니시드', '도미넌트 디미니시드'], en: ['Half-Whole Diminished', 'Dominant Diminished'] },
    modeOf: { id: 'diminished-whole-half', degree: 2 },
  },
  { id: 'augmented', group: 'symmetric', tier: 2, formula: f('1 #2 3 5 #5 7'), name: { ko: '증음계', en: 'Augmented' } },
  {
    id: 'chromatic',
    group: 'symmetric',
    tier: 2,
    formula: f('1 b2 2 b3 3 4 #4 5 b6 6 b7 7'),
    name: { ko: '반음계', en: 'Chromatic' },
    dictionaryOnly: true,
    source: '화성적 반음계 철자',
  },

  // ⑤ 비밥
  { id: 'bebop-dominant', group: 'bebop', tier: 2, formula: f('1 2 3 4 5 6 b7 7'), name: { ko: '도미넌트 비밥', en: 'Bebop Dominant' } },
  { id: 'bebop-major', group: 'bebop', tier: 2, formula: f('1 2 3 4 5 #5 6 7'), name: { ko: '메이저 비밥', en: 'Bebop Major' } },
  {
    id: 'bebop-dorian',
    group: 'bebop',
    tier: 2,
    formula: f('1 2 b3 3 4 5 6 b7'),
    name: { ko: '도리안 비밥', en: 'Bebop Dorian' },
    aliases: { ko: ['마이너 비밥'], en: ['Bebop Minor'] },
  },

  // ⑥ 일본 음계
  { id: 'yonanuki-major', group: 'japanese', tier: 3, formula: f('1 2 3 5 6'), name: { ko: '요나누키 장음계', en: 'Yonanuki Major' } },
  { id: 'yonanuki-minor', group: 'japanese', tier: 3, formula: f('1 2 b3 5 b6'), name: { ko: '요나누키 단음계', en: 'Yonanuki Minor' } },
  {
    id: 'miyako-bushi',
    group: 'japanese',
    tier: 3,
    formula: f('1 b2 4 5 b6'),
    name: { ko: '미야코부시 음계', en: 'Miyako-bushi' },
    aliases: { ko: ['인 음계', '음음계'], en: ['In', 'Miyako-bushi'] },
    source: '고이즈미 후미오 테트라코드 이론 (가운뎃음이 아래 핵음에서 반음)',
  },
  { id: 'ritsu', group: 'japanese', tier: 3, formula: f('1 2 4 5 6'), name: { ko: '리쓰 음계', en: 'Ritsu' }, source: '고이즈미 테트라코드 (온음)' },
  {
    id: 'minyo',
    group: 'japanese',
    tier: 3,
    formula: f('1 b3 4 5 b7'),
    name: { ko: '민요 음계', en: "Min'yō" },
    aliases: { en: ['Minyo'] },
    source: '고이즈미 테트라코드 (단3도)',
  },
  {
    id: 'ryukyu',
    group: 'japanese',
    tier: 3,
    formula: f('1 3 4 5 7'),
    name: { ko: '류큐 음계', en: 'Ryūkyū' },
    aliases: { ko: ['오키나와 음계'], en: ['Ryukyu', 'Okinawan'] },
    source: '고이즈미 테트라코드 (장3도)',
  },
  {
    id: 'hirajoshi',
    group: 'japanese',
    tier: 3,
    formula: f('1 2 b3 5 b6'),
    name: { ko: '히라조시', en: 'Hirajōshi' },
    aliases: { en: ['Hirajoshi'] },
    source: 'Speed, Kostka & Payne의 정의. 출처마다 선법이 다름 (Burrows 1 3 #4 5 7, Sachs/Slonimsky 1 b2 4 b5 b7)',
  },
  { id: 'iwato', group: 'japanese', tier: 3, formula: f('1 b2 4 b5 b7'), name: { ko: '이와토', en: 'Iwato' }, source: '서양 음계 자료 기준' },
  {
    id: 'insen',
    group: 'japanese',
    tier: 3,
    formula: f('1 b2 4 5 b7'),
    name: { ko: '인센', en: 'Insen' },
    aliases: { en: ['In Sen'] },
    source: '서양 음계 자료 기준',
  },

  // ⑦ 그 외 지역·특수 음계
  {
    id: 'hungarian-minor',
    group: 'world',
    tier: 3,
    formula: f('1 2 b3 #4 5 b6 7'),
    name: { ko: '헝가리안 마이너', en: 'Hungarian Minor' },
    aliases: { ko: ['집시 마이너', '더블 하모닉 마이너'], en: ['Gypsy Minor', 'Double Harmonic Minor'] },
  },
  { id: 'hungarian-major', group: 'world', tier: 3, formula: f('1 #2 3 #4 5 6 b7'), name: { ko: '헝가리안 메이저', en: 'Hungarian Major' } },
  {
    id: 'double-harmonic-major',
    group: 'world',
    tier: 3,
    formula: f('1 b2 3 4 5 b6 7'),
    name: { ko: '더블 하모닉 메이저', en: 'Double Harmonic Major' },
    aliases: { ko: ['비잔틴', '아라빅'], en: ['Byzantine', 'Arabic', 'Gypsy Major'] },
  },
  { id: 'neapolitan-major', group: 'world', tier: 3, formula: f('1 b2 b3 4 5 6 7'), name: { ko: '나폴리탄 메이저', en: 'Neapolitan Major' } },
  { id: 'neapolitan-minor', group: 'world', tier: 3, formula: f('1 b2 b3 4 5 b6 7'), name: { ko: '나폴리탄 마이너', en: 'Neapolitan Minor' } },
  { id: 'enigmatic', group: 'world', tier: 3, formula: f('1 b2 3 #4 #5 #6 7'), name: { ko: '에니그마틱', en: 'Enigmatic' }, noticeKey: 'enigmatic', source: '베르디, 상행형' },
  { id: 'persian', group: 'world', tier: 3, formula: f('1 b2 3 4 b5 b6 7'), name: { ko: '페르시안', en: 'Persian' } },
  {
    id: 'prometheus',
    group: 'world',
    tier: 3,
    formula: f('1 2 3 #4 6 b7'),
    name: { ko: '프로메테우스', en: 'Prometheus' },
    aliases: { ko: ['신비화음 음계'], en: ['Mystic'] },
    source: '스크랴빈',
  },

  // ⑧ 한국 전통 음계 (평균율 근사)
  {
    id: 'pyeongjo',
    group: 'korean',
    tier: 3,
    formula: f('1 2 4 5 6'),
    name: { ko: '평조', en: 'Pyeongjo' },
    noticeKey: 'korean',
    source: '치조(徵調)형 5음 음계, 평균율 근사',
  },
  {
    id: 'gyemyeonjo',
    group: 'korean',
    tier: 3,
    formula: f('1 b3 4 5 b7'),
    name: { ko: '계면조', en: 'Gyemyeonjo' },
    noticeKey: 'korean',
    source: '우조(羽調)형 5음 음계, 평균율 근사',
  },
]

export const SCALE_BY_ID: ReadonlyMap<string, ScaleDef> = new Map(SCALES.map((s) => [s.id, s]))
