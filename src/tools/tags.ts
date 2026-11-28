/**
 * 검색용 태그.
 * 레지스트리의 tags에는 아래 한국어 태그만 쓸 수 있다 (목록에 없는 태그를 쓰면 타입 오류).
 * 다른 언어 화면에서도 찾을 수 있도록 태그마다 en, ja, zh 번역을 둔다.
 * 검색은 한국어 태그와 현재 언어 번역을 함께 본다 → 영어 화면에서 "딜레이", "delay" 모두 찾아진다.
 * 번역을 여러 개 두면 모두 검색어로 쓰인다 (예: 팬 → pan, panning).
 */

type TagTranslation = { en: readonly string[]; ja: readonly string[]; zh: readonly string[] }

export const TAGS = {
  음감: { en: ['pitch', 'perfect pitch'], ja: ['音感', '絶対音感'], zh: ['音感', '绝对音感'] },
  피아노: { en: ['piano'], ja: ['ピアノ'], zh: ['钢琴'] },
  청음: { en: ['ear training'], ja: ['聴音', 'イヤートレーニング'], zh: ['练耳'] },
  상대음감: { en: ['relative pitch'], ja: ['相対音感'], zh: ['相对音感'] },
  인터벌: { en: ['interval'], ja: ['インターバル', '音程'], zh: ['音程'] },
  화성: { en: ['harmony'], ja: ['和声'], zh: ['和声'] },
  음색: { en: ['timbre'], ja: ['音色'], zh: ['音色'] },
  오케스트레이션: { en: ['orchestration'], ja: ['オーケストレーション'], zh: ['配器'] },
  주파수: { en: ['frequency', 'hz'], ja: ['周波数'], zh: ['频率'] },
  EQ: { en: ['equalizer'], ja: ['イコライザー'], zh: ['均衡器'] },
  스테레오: { en: ['stereo'], ja: ['ステレオ'], zh: ['立体声'] },
  팬: { en: ['pan', 'panning'], ja: ['パン', 'パンニング'], zh: ['声像'] },
  믹싱: { en: ['mixing'], ja: ['ミキシング', 'ミックス'], zh: ['混音'] },
  레벨: { en: ['level'], ja: ['レベル'], zh: ['电平'] },
  dB: { en: ['decibel'], ja: ['デシベル'], zh: ['分贝'] },
  템포: { en: ['tempo', 'bpm'], ja: ['テンポ'], zh: ['速度'] },
  박자: { en: ['meter', 'time signature', 'beat'], ja: ['拍子'], zh: ['拍子', '节拍'] },
  연습: { en: ['practice'], ja: ['練習'], zh: ['练习'] },
  변박: { en: ['odd meter', 'meter change'], ja: ['変拍子'], zh: ['变拍子'] },
  폴리리듬: { en: ['polyrhythm'], ja: ['ポリリズム'], zh: ['复节奏'] },
  코드: { en: ['chord'], ja: ['コード', '和音'], zh: ['和弦'] },
  MIDI: { en: [], ja: [], zh: [] },
  스케일: { en: ['scale'], ja: ['スケール', '音階'], zh: ['音阶'] },
  모드: { en: ['mode'], ja: ['モード', '旋法'], zh: ['调式'] },
  이론: { en: ['music theory', 'theory'], ja: ['音楽理論', '理論'], zh: ['乐理'] },
  '4성부': { en: ['four-part', 'satb'], ja: ['四声体', '4声体'], zh: ['四部和声'] },
  병행5도: { en: ['parallel fifths'], ja: ['平行五度', '連続五度'], zh: ['平行五度'] },
  영상음악: { en: ['film scoring', 'film music'], ja: ['映像音楽', '劇伴'], zh: ['影视配乐'] },
  타임코드: { en: ['timecode'], ja: ['タイムコード'], zh: ['时间码'] },
  싱크: { en: ['sync'], ja: ['シンク', '同期'], zh: ['同步'] },
  음역: { en: ['range'], ja: ['音域'], zh: ['音域'] },
  이조: { en: ['transposition'], ja: ['移調'], zh: ['移调'] },
  현악기: { en: ['strings', 'string instruments'], ja: ['弦楽器'], zh: ['弦乐器'] },
  바이올린: { en: ['violin'], ja: ['バイオリン', 'ヴァイオリン'], zh: ['小提琴'] },
  첼로: { en: ['cello'], ja: ['チェロ'], zh: ['大提琴'] },
  중음: { en: ['double stop'], ja: ['重音'], zh: ['双音'] },
  관악기: { en: ['winds', 'wind instruments'], ja: ['管楽器'], zh: ['管乐器'] },
  목관: { en: ['woodwinds'], ja: ['木管'], zh: ['木管'] },
  금관: { en: ['brass'], ja: ['金管'], zh: ['铜管'] },
  운지: { en: ['fingering'], ja: ['運指'], zh: ['指法'] },
  음정: { en: ['pitch', 'intonation'], ja: ['音程', 'ピッチ'], zh: ['音准', '音高'] },
  튜닝: { en: ['tuning'], ja: ['チューニング'], zh: ['调音'] },
  마이크: { en: ['microphone', 'mic'], ja: ['マイク'], zh: ['麦克风'] },
  딜레이: { en: ['delay'], ja: ['ディレイ'], zh: ['延迟'] },
  리버브: { en: ['reverb'], ja: ['リバーブ'], zh: ['混响'] },
  음이름: { en: ['note name'], ja: ['音名'], zh: ['音名'] },
  작편곡: { en: ['composition', 'arranging'], ja: ['作編曲', '作曲', '編曲'], zh: ['作编曲', '作曲', '编曲'] },
  LUFS: { en: ['loudness'], ja: ['ラウドネス'], zh: ['响度'] },
  마스터링: { en: ['mastering'], ja: ['マスタリング'], zh: ['母带'] },
  레퍼런스: { en: ['reference'], ja: ['リファレンス'], zh: ['参考'] },
  위상: { en: ['phase'], ja: ['位相'], zh: ['相位'] },
  모노: { en: ['mono'], ja: ['モノラル', 'モノ'], zh: ['单声道'] },
  '룸 어쿠스틱': { en: ['room acoustics'], ja: ['ルームアコースティック', '室内音響'], zh: ['房间声学'] },
  모니터링: { en: ['monitoring'], ja: ['モニタリング'], zh: ['监听'] },
  저음: { en: ['bass', 'low end'], ja: ['低音', '低域'], zh: ['低音', '低频'] },
} as const satisfies Record<string, TagTranslation>

export type Tag = keyof typeof TAGS
