import type { Strings } from './ko'

/**
 * 日本語の文言。ko.ts と同じ構造（Strings 型で強制）。
 * 文体: です・ます調。指示は「〜してください」。
 */
export const ja: Strings = {
  meta: {
    siteName: 'unluxidTOOLS',
    description:
      '音楽制作者のためのイヤートレーニングと制作ツール集。サイン波の周波数当て、パンニング位置当てなどをブラウザですぐに無料で使えます。',
  },

  langMenu: {
    label: '言語',
    button: '言語を選択（現在: {name}）',
  },

  common: {
    close: '閉じる',
    back: '戻る',
    soon: '準備中',
    open: '開く',
    skipToContent: '本文へスキップ',
    loading: '読み込み中…',
    loadError: 'ツールを読み込めませんでした。ネットワーク接続を確認して、ページを再読み込みしてください。',
    reload: '再読み込み',
  },

  nav: {
    train: 'トレーニング',
    tools: 'ツール',
    about: 'サイト紹介',
    devSite: '開発者のサイト',
    devGithub: '開発者の GitHub',
    menu: 'メニュー',
    mainNav: 'メインメニュー',
    home: 'unluxidTOOLS ホーム',
  },

  theme: {
    toLight: 'ライトモードに切り替え',
    toDark: 'ダークモードに切り替え',
    light: 'ライト',
    dark: 'ダーク',
  },

  volume: {
    label: 'マスターボリューム',
    mute: 'ミュート',
    unmute: 'ミュート解除',
    open: '音量調整を開く',
  },

  home: {
    eyebrow: 'Ear training & studio utilities',
    title: '訓練が人を作る',
    lead: '音楽制作者のためのイヤートレーニングと制作ツール集です。インストールや登録なしで、ブラウザですぐに使えます。',
    ctaTrain: 'トレーニングを始める',
    ctaTools: 'ツールを見る',
    trainHeading: 'トレーニング',
    toolsHeading: 'ツール',
    more: 'すべて見る',
  },

  category: {
    train: { title: 'トレーニング' },
    tools: { title: 'ツール' },
  },

  card: {
    ready: '利用可能',
    soon: '準備中',
    soonAria: '{name}、準備中',
  },

  tools: {
    frequency: { name: 'サイン波の周波数当て', desc: 'サイン波の周波数を対数グラフで当てる' },
    panning: { name: 'パンニング位置当て', desc: 'ピンクノイズの位置を L100〜R100 で当てる' },
    'absolute-pitch': { name: '絶対音感トレーニング', desc: '基準音なしで音名を当てる' },
    timbre: { name: '楽器の音色当て', desc: '短いフレーズを聴いて楽器を当てる' },
    'eq-band': { name: 'EQ 帯域当て', desc: 'ブースト、カットされた帯域を耳で探す' },
    'loudness-diff': { name: '音量差当て', desc: '2つの音の音量差を dB 単位で当てる' },
    'string-position': { name: '弦楽器の指板位置、重音奏法の判定', desc: '音の指板位置と重音奏法の可否を確認する' },
    'wind-fingering': { name: '管楽器の運指', desc: '管楽器ごとの運指を音名で調べる' },
    'instrument-range': { name: '楽器の音域、移調リファレンス', desc: 'オーケストラ楽器の音域と移調を一覧で見る' },
    'chord-finder': { name: 'コード判別', desc: '入力した音からコード名を調べる' },
    'bpm-ms': { name: 'BPM ↔ ms 計算機', desc: 'ディレイ、リバーブタイムを音符の長さで計算する' },
    'freq-note': { name: '周波数 ↔ 音名 変換', desc: 'Hz と音名、cent のずれを相互に変換する' },
    'loudness-meter': { name: 'ラウドネスメーター', desc: 'ファイルの LUFS とトゥルーピークを測定する' },
  },

  toolPage: {
    notFoundTitle: '存在しないツール',
    notFoundBody: 'アドレスを確認してください。',
    soonTitle: '準備中',
    soonBody: 'このツールはまだ制作中です。',
    backToList: '{category}一覧へ',
  },

  safety: {
    title: '再生前の確認',
    items: [
      '音量は低めから始めて、少しずつ上げてください。',
      '正確なトレーニングのため、ヘッドホンの使用をおすすめします。',
      'iPhone は側面の消音スイッチをオフにしないと音が出ません。',
    ],
    confirm: '確認',
  },

  quiz: {
    difficulty: '難易度',
    levels: { 1: '入門', 2: '初級', 3: '中級', 4: '上級', 5: '最上級' },
    start: 'セット開始',
    replay: 'もう一度聴く',
    play: '聴く',
    playing: '再生中…',
    next: '次の問題',
    finish: '結果を見る',
    restart: '同じ難易度でもう一度',
    changeDifficulty: '難易度を変更',
    quit: 'セットを中断',
    question: '問題',
    progress: '{current} / {total}',
    score: 'スコア',
    streak: '連続正解',
    correct: '正解',
    wrong: '不正解',
    yourAnswer: 'あなたの答え',
    answer: '正解',
    error: '誤差',
    tolerance: '許容範囲',
    shortcuts: 'もう一度聴く: Space\n次の問題: Enter',
    answerPrompt: '音を聴いてグラフをクリックしてください。',
    resultTitle: 'セット結果',
    accuracy: '正答率',
    meanError: '平均誤差',
    best: 'ベスト記録',
    recent: '最近の記録',
    newBest: 'ベスト記録更新',
    noRecord: '記録なし',
    recordLine: '{correct}/{total}、平均誤差 {error}',
    recordsHeading: '{level}の記録',
    changeLocked: 'セットの途中で難易度は変更できません。',
  },

  frequency: {
    intro: 'サイン波を2秒間再生します。その周波数を対数グラフでクリックしてください。',
    rangeLine: '出題範囲 {lo} 〜 {hi}（全難易度共通）、許容範囲 ±{tol} cent',
    graphLabel: '周波数の回答グラフ（20Hz〜20kHz、対数スケール）',
    keyboardHint: 'キーボード: ←/→ で移動（Shift: 大きく）、Enter で回答',
    hover: '{value}',
    yourPick: 'あなたの答え',
    target: '正解',
    errorCents: '{value} cent',
    errorHz: '{value} Hz',
    notices: {
      speakers: 'ノートパソコンやスマートフォンのスピーカーでは、100Hz 以下の再生が難しい場合があります。',
      highFreq: '高音域のサイン波は耳を疲れさせます。音量を低く保ち、必ず休憩を取ってください。',
    },
  },

  panning: {
    intro: 'ピンクノイズを L100〜R100 のランダムな位置で2秒間再生します。聞こえた位置をバーでクリックしてください。',
    toleranceLine: '許容範囲 ±{tol}',
    edgeBonusOn: '端の補正オン（|位置| > 70 のとき許容範囲 ×1.25）',
    edgeBonusOff: '端の補正オフ',
    edgeBonusToggle: '端の補正',
    barLabel: 'パンニングの回答バー（L100 〜 C 〜 R100）',
    keyboardHint: 'キーボード: ←/→ で移動（Shift: 大きく）、Enter で回答',
    headphoneTitle: 'ヘッドホンの確認',
    headphoneDesc: 'まず左右が正しく聞こえるか確認してください。',
    leftOnly: '左だけ再生',
    rightOnly: '右だけ再生',
    source: 'ソース',
    sources: { pink: 'ピンクノイズ' },
    errRight: '右に {value}',
    errLeft: '左に {value}',
    errNone: 'ぴったり一致',
    notices: {
      panLaw: 'ブラウザのパンナーは equal-power（-3dB）方式のため、DAW のパンロー（pan law）と異なる場合があります。',
      deviceFx:
        '端末の EQ、空間オーディオ、Dolby Atmos などのエフェクトはオフにしてください。オンのままだと位置を正確に判別できません。',
      loudness: '音量で位置を推測できないよう、問題ごとに全体の音量を ±1.5dB の範囲でランダムに変えています。',
    },
  },

  settings: {
    title: '設定',
    audio: 'オーディオ',
    volumeHelp: 'すべてのツールに共通で適用されます。必ず低い音量から始めてください。',
    appearance: '表示',
    themeLabel: 'テーマ',
    training: 'トレーニング',
    panEdgeBonus: 'パンニング: 端の許容範囲補正',
    panEdgeBonusHelp: '正解の位置が L70/R70 より外側の場合、許容範囲を 1.25 倍に広げます。',
    data: 'データ',
    resetRecords: 'トレーニング記録をすべて削除',
    resetConfirm: 'すべてのトレーニング記録を削除します。元に戻せません。続けますか？',
    resetDone: '記録を削除しました。',
    resetSafety: '初回再生の案内をもう一度表示',
    resetSafetyDone: '次の再生時に案内を再表示します。',
    storageNote: '設定と記録はローカルにのみ保存され、サーバーには送信されません。',
  },

  about: {
    title: 'サイト紹介',
    headline: '訓練が人を作る。',
    intro: [
      '音楽制作者のためのイヤートレーニングと制作ツール集です。',
      'インストールや会員登録なしで、ブラウザからすぐに無料で使えます。',
      '毎日少しずつ耳を鍛えて、制作の基準を作ってみてください。',
    ],
    notesHeading: '知っておきたいこと',
    ears: {
      title: '必ず耳を大切に扱ってください。',
      body: [
        '最初は音量を低く設定し、特に高音域のサイン波は長時間聴かないでください。',
        '正確なイヤートレーニングのため、ヘッドホンの使用と、端末の EQ や立体音響機能をオフにすることをおすすめします。',
      ],
    },
    storage: {
      title: '記録はブラウザにのみ保存されます。',
      body: [
        'トレーニングのスコアと設定は、使用中の端末のブラウザにのみ保存され、サーバーには送信されません。',
        'ブラウザのデータを削除したり、別の端末やブラウザを使ったりすると、記録は引き継がれません。',
        '訪問者のトラッキングツールは使用していません。',
      ],
    },
    reference: {
      title: 'ツールは参考用です。',
      body: [
        '運指、指板位置、重音奏法の判定などの結果は、一般的な基準に基づいて計算されます。',
        '実際の結果は楽器、奏者、演奏スタイルによって異なる場合があるため、重要な作業では奏者に直接確認してください。',
      ],
    },
    envHeading: '推奨環境',
    env: [
      '最新版の Chrome または Edge ブラウザの使用をおすすめします。',
      '**Safari および iOS、iPadOS では MIDI キーボード入力に対応していません。** これらの環境では画面上の鍵盤を使ってください。',
    ],
    makerHeading: '制作',
    makerName: 'UnluXidDream',
    makerRoles: '作曲家、エンジニア、バイブコーダー',
    youtube: { label: 'YouTube', desc: '役に立ったら、ぜひ私の音楽を聴いてみてください。' },
    kofi: { label: 'Ko-fi', desc: '**とても**役に立ったら、コーヒー1杯で応援していただけるとうれしいです。' },
    reportHeading: '不具合の報告',
    reportLabel: 'GitHub Issues',
    reportDesc: '不具合や改善のご意見は GitHub にお寄せください。',
    contactHeading: '制作のご依頼',
    contactLabel: 'unluxiddream@naver.com',
    contactDesc: '制作のご依頼はメールでお送りください。',
    creditHeading: 'クレジット',
    credit: '© 2026 UnluXidDream',
    newWindow: '（新しいウィンドウ）',
  },

  notFound: {
    title: 'ページが見つかりません',
    body: 'アドレスが変更されたか、存在しないページです。',
    home: 'ホームへ',
  },

  footer: {
    brandAlias: 'アンルシッドツール',
    copy: '© {year} UnluXidDream. All rights reserved.',
    social: 'ソーシャルリンク',
    newWindow: '（新しいウィンドウ）',
  },
}
