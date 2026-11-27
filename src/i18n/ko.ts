/**
 * 화면에 보이는 모든 한국어 문구.
 * 다른 언어 파일(en.ts, ja.ts, zh.ts)은 이 파일과 같은 구조를 따른다.
 * 타입(Strings)이 같은 구조를 강제하므로 빠진 키는 타입 검사에서 잡힌다.
 * {name} 형태의 자리표시는 fmt()로 채운다.
 *
 * 문체 규칙:
 *   - 문장은 "~합니다 / ~하십시오" (꼭 지켜야 하는 당부는 "~해 주세요"도 허용)
 *   - 짧은 라벨·카드 설명은 명사형 ("기록 없음", "~에서 찾기")
 *   - "~해요", "~있어요" 같은 친근체는 쓰지 않는다
 */
export const ko = {
  meta: {
    siteName: 'unluxidTOOLS',
    /** 검색엔진, 링크 미리보기용 설명 */
    description: '음악 제작자를 위한 청감 훈련 및 실무 도구 모음. 사인파 주파수 찾기, 패닝 위치 찾기 등을 브라우저에서 바로 무료로 사용할 수 있습니다.',
  },

  langMenu: {
    label: '언어',
    button: '언어 선택 (현재: {name})',
  },

  common: {
    close: '닫기',
    back: '돌아가기',
    soon: '준비 중',
    open: '열기',
    skipToContent: '본문으로 건너뛰기',
    loading: '불러오는 중…',
    loadError: '툴을 불러오지 못했습니다. 네트워크 상태를 확인하고 새로고침하십시오.',
    reload: '새로고침',
  },

  nav: {
    train: '훈련',
    tools: '도구',
    about: '소개',
    devSite: '개발자 홈페이지',
    devGithub: '개발자 GitHub',
    menu: '메뉴',
    mainNav: '주 메뉴',
    home: 'unluxidTOOLS 첫 화면',
  },

  theme: {
    toLight: '라이트 모드로 전환',
    toDark: '다크 모드로 전환',
    light: '라이트',
    dark: '다크',
  },

  volume: {
    label: '마스터 볼륨',
    mute: '음소거',
    unmute: '음소거 해제',
    open: '볼륨 조절 열기',
  },

  home: {
    eyebrow: 'Ear training & studio utilities',
    title: '훈련이 사람을 만든다',
    lead: '음악 제작자를 위한 청감 훈련 및 실무 도구 모음입니다. 설치, 가입 없이 브라우저에서 바로 사용할 수 있습니다.',
    ctaTrain: '훈련 시작',
    ctaTools: '도구 보기',
    trainHeading: '훈련',
    toolsHeading: '도구',
    more: '전체 보기',
  },

  category: {
    train: { title: '훈련' },
    tools: { title: '도구' },
  },

  card: {
    ready: '사용 가능',
    soon: '준비 중',
    soonAria: '{name}, 준비 중',
  },

  tools: {
    frequency: { name: '사인파 주파수 찾기', desc: '사인파의 주파수를 로그 그래프에서 찾기' },
    panning: { name: '패닝 위치 찾기', desc: '핑크노이즈의 위치를 L100~R100에서 찾기' },
    'absolute-pitch': { name: '절대음감 훈련', desc: '기준음 없이 음이름 맞히기' },
    timbre: { name: '악기 음색 맞히기', desc: '짧은 프레이즈를 듣고 악기 맞히기' },
    'eq-band': { name: 'EQ 대역 맞히기', desc: '부스트, 컷된 대역을 귀로 찾기' },
    'loudness-diff': { name: '음량 차이 맞히기', desc: '두 소리의 음량 차이를 dB 단위로 맞히기' },
    'string-position': { name: '현악기 지판 위치, 중음주법 판정', desc: '음의 지판 위치와 더블 스톱 가능 여부 확인하기' },
    'wind-fingering': { name: '관악기 운지법', desc: '관악기별 운지를 음이름으로 찾기' },
    'instrument-range': { name: '악기 음역, 이조 레퍼런스', desc: '관현악 악기의 음역과 이조를 한눈에 보기' },
    'chord-finder': { name: '코드 판별기', desc: '입력한 음들로 코드 이름 찾기' },
    'bpm-ms': { name: 'BPM ↔ ms 계산기', desc: '딜레이, 리버브 타임을 음표 길이로 계산하기' },
    'freq-note': { name: '주파수 ↔ 음이름 변환', desc: 'Hz와 음이름, cent 오차를 서로 변환하기' },
    'loudness-meter': { name: '라우드니스 미터', desc: '파일의 LUFS와 트루 피크 측정하기' },
  },

  toolPage: {
    notFoundTitle: '존재하지 않는 툴',
    notFoundBody: '주소를 확인하십시오.',
    soonTitle: '준비 중',
    soonBody: '아직 제작 중인 툴입니다.',
    backToList: '{category} 목록으로',
  },

  safety: {
    title: '재생 전 확인',
    items: [
      '볼륨을 낮게 시작해서 조금씩 올리십시오.',
      '정확한 훈련을 위해 헤드폰 사용을 권장합니다.',
      '아이폰은 측면의 무음 스위치를 꺼야 소리가 납니다.',
    ],
    confirm: '확인',
  },

  quiz: {
    difficulty: '난이도',
    levels: { 1: '최하', 2: '하', 3: '중', 4: '상', 5: '최상' },
    start: '세트 시작',
    replay: '다시 듣기',
    play: '듣기',
    playing: '재생 중…',
    next: '다음 문제',
    finish: '결과 보기',
    restart: '같은 난이도로 다시',
    changeDifficulty: '난이도 변경',
    quit: '세트 중단',
    question: '문제',
    progress: '{current} / {total}',
    score: '점수',
    streak: '연속 정답',
    correct: '정답',
    wrong: '오답',
    yourAnswer: '내 답',
    answer: '정답',
    error: '오차',
    tolerance: '인정 범위',
    shortcuts: '다시 듣기: Space\n다음 문제: Enter',
    answerPrompt: '소리를 듣고 그래프를 클릭하십시오.',
    resultTitle: '세트 결과',
    accuracy: '정답률',
    meanError: '평균 오차',
    best: '최고 기록',
    recent: '최근 기록',
    newBest: '최고 기록 갱신',
    noRecord: '기록 없음',
    recordLine: '{correct}/{total}, 평균 오차 {error}',
    recordsHeading: '{level} 기록',
    changeLocked: '세트 진행 중에는 난이도를 변경할 수 없습니다.',
  },

  frequency: {
    intro: '2초간 사인파를 재생합니다. 정답 주파수를 로그 그래프에서 클릭하십시오.',
    rangeLine: '출제 범위 {lo} ~ {hi} (전 난이도 공통), 인정 범위 ±{tol} cent',
    graphLabel: '주파수 답 입력 그래프 (20Hz~20kHz, 로그 스케일)',
    keyboardHint: '키보드: ←/→ 이동 (Shift: 크게), Enter 제출',
    hover: '{value}',
    yourPick: '내 답',
    target: '정답',
    errorCents: '{value} cent',
    errorHz: '{value} Hz',
    notices: {
      speakers: '노트북, 휴대폰 스피커는 100Hz 이하 재생이 어려울 수 있습니다.',
      highFreq: '고음역 사인파는 귀를 피로하게 합니다. 볼륨을 낮게 유지하고, 반드시 휴식 시간을 가지십시오.',
    },
  },

  panning: {
    intro: '2초간 핑크노이즈를 L100~R100 사이 임의 위치에 재생합니다. 소리의 위치를 바에서 클릭하십시오.',
    toleranceLine: '인정 범위 ±{tol}',
    edgeBonusOn: '가장자리 보정 켬 (|위치| > 70일 때 인정 범위 ×1.25)',
    edgeBonusOff: '가장자리 보정 끔',
    edgeBonusToggle: '가장자리 보정',
    barLabel: '패닝 답 입력 바 (L100 ~ C ~ R100)',
    keyboardHint: '키보드: ←/→ 이동 (Shift: 크게), Enter 제출',
    headphoneTitle: '헤드폰 확인',
    headphoneDesc: '좌우가 올바르게 들리는지 먼저 확인하십시오.',
    leftOnly: '왼쪽만 재생',
    rightOnly: '오른쪽만 재생',
    source: '소스',
    sources: { pink: '핑크노이즈' },
    errRight: '오른쪽으로 {value}',
    errLeft: '왼쪽으로 {value}',
    errNone: '정확히 일치',
    notices: {
      panLaw: '브라우저 패너는 equal-power(-3dB) 방식이므로 DAW의 팬 법칙과 차이가 있을 수 있습니다.',
      deviceFx: '기기의 EQ, 공간 음향, 돌비 애트모스 등의 효과를 끄십시오. 켜져 있으면 위치를 정확히 판별할 수 없습니다.',
      loudness: '음량으로 위치를 추측할 수 없도록 문제마다 전체 음량을 ±1.5dB 범위에서 무작위로 변경합니다.',
    },
  },

  settings: {
    title: '설정',
    audio: '오디오',
    volumeHelp: '모든 툴에 공통적으로 적용됩니다. 반드시 낮은 볼륨에서 시작해 주세요.',
    appearance: '화면',
    themeLabel: '테마',
    training: '훈련',
    panEdgeBonus: '패닝: 가장자리 인정 범위 보정',
    panEdgeBonusHelp: '정답 위치가 L70/R70보다 바깥일 경우, 인정 범위를 1.25배로 넓힙니다.',
    data: '데이터',
    resetRecords: '훈련 기록 전체 삭제',
    resetConfirm: '모든 훈련 기록을 삭제합니다. 되돌릴 수 없습니다. 계속하시겠습니까?',
    resetDone: '기록을 삭제했습니다.',
    resetSafety: '첫 재생 안내 다시 보기',
    resetSafetyDone: '다음 재생 시 안내를 다시 표시합니다.',
    storageNote: '설정과 기록은 로컬에만 저장되며, 서버로 전송하지 않습니다.',
  },

  about: {
    title: '소개',
    // **굵게** 표시는 RichText 컴포넌트가 <strong>으로 바꾼다
    headline: '훈련이 사람을 만든다.',
    intro: [
      '음악 제작자를 위한 청감 훈련 및 실무 도구 모음입니다.',
      '설치나 회원가입 없이 브라우저에서 바로 무료로 사용할 수 있습니다.',
      '매일 조금씩 귀를 단련하며 작업 기준을 세워 보시기 바랍니다.',
    ],
    notesHeading: '알아두면 좋은 것',
    ears: {
      title: '반드시 귀를 소중히 다루시기 바랍니다.',
      body: [
        '처음에는 볼륨을 낮게 설정하고, 특히 고음역 사인파는 장시간 청취하지 마시기 바랍니다.',
        '정확한 청감 훈련을 위해 헤드폰 사용을 권장하며, 기기의 EQ 및 입체 음향 기능은 끄는 것을 권장합니다.',
      ],
    },
    storage: {
      title: '기록은 브라우저에만 저장됩니다.',
      body: [
        '훈련 점수와 설정은 현재 사용 중인 기기의 브라우저에만 저장되며 서버로 전송되지 않습니다.',
        '브라우저 데이터를 삭제하거나 다른 기기, 브라우저를 사용하면 기록이 이어지지 않습니다.',
        '방문자 추적 도구는 사용하지 않습니다.',
      ],
    },
    reference: {
      title: '도구는 참고용입니다.',
      body: [
        '운지법, 지판 위치, 중음주법 판정 등의 결과는 일반적인 기준에 따라 계산됩니다.',
        '실제 결과는 악기, 연주자, 연주 스타일에 따라 달라질 수 있으므로 중요한 작업에는 연주자와 직접 확인하시기 바랍니다.',
      ],
    },
    envHeading: '권장 환경',
    env: [
      '최신 버전의 Chrome 또는 Edge 브라우저 사용을 권장합니다.',
      '**Safari 및 iOS, iPadOS 환경에서는 MIDI 키보드 입력이 지원되지 않습니다.** 해당 환경에서는 화면 건반을 사용해 주시기 바랍니다.',
    ],
    makerHeading: '제작',
    makerName: 'UnluXidDream',
    makerRoles: '작곡가, 엔지니어, 바이브코더',
    youtube: { label: 'YouTube', desc: '도움이 되었다면 제 음악을 들어 보시기 바랍니다.' },
    kofi: { label: 'Ko-fi', desc: '**많은** 도움이 되었다면 커피 한 잔으로 응원해 주시기 바랍니다.' },
    reportHeading: '오류 제보',
    reportLabel: 'GitHub Issues',
    reportDesc: '오류나 개선 의견을 GitHub에 남겨 주시기 바랍니다.',
    contactHeading: '작업 의뢰',
    contactLabel: 'unluxiddream@naver.com',
    contactDesc: '메일로 작업 의뢰를 보내 주시기 바랍니다.',
    creditHeading: '크레딧',
    credit: '© 2026 UnluXidDream',
    newWindow: '(새 창)',
  },

  notFound: {
    title: '페이지를 찾을 수 없습니다',
    body: '주소가 변경되었거나 존재하지 않는 페이지입니다.',
    home: '첫 화면으로',
  },

  footer: {
    brandAlias: '언루시드 툴즈',
    copy: '© {year} UnluXidDream. All rights reserved.',
    social: '소셜 링크',
    newWindow: '(새 창)',
  },
}

/** 모든 말단 값을 string으로 바꾼 같은 모양의 타입. 다른 언어 파일이 이 타입을 따르게 한다. */
type DeepStrings<T> = T extends string
  ? string
  : T extends readonly string[]
    ? readonly string[]
    : { [K in keyof T]: DeepStrings<T[K]> }

export type Strings = DeepStrings<typeof ko>
