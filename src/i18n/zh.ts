import type { Strings } from './ko'

/**
 * 简体中文文案。与 ko.ts 结构相同（由 Strings 类型强制）。
 * 文风: 简洁书面语，指示使用“请……”。
 */
export const zh: Strings = {
  meta: {
    siteName: 'unluxidTOOLS',
    description: '面向音乐制作人的练耳训练与制作工具合集。正弦波频率辨识、声像位置辨识等，在浏览器中即可免费使用。',
  },

  langMenu: {
    label: '语言',
    button: '选择语言（当前: {name}）',
  },

  common: {
    close: '关闭',
    back: '返回',
    soon: '即将推出',
    open: '打开',
    skipToContent: '跳到正文',
    loading: '加载中…',
    loadError: '无法加载工具。请检查网络连接后刷新页面。',
    reload: '刷新',
  },

  nav: {
    train: '训练',
    tools: '工具',
    about: '关于',
    devSite: '开发者主页',
    devGithub: '开发者 GitHub',
    menu: '菜单',
    mainNav: '主菜单',
    home: 'unluxidTOOLS 首页',
  },

  theme: {
    toLight: '切换到浅色模式',
    toDark: '切换到深色模式',
    light: '浅色',
    dark: '深色',
  },

  volume: {
    label: '主音量',
    mute: '静音',
    unmute: '取消静音',
    open: '打开音量调节',
  },

  home: {
    eyebrow: 'Ear training & studio utilities',
    title: '训练造就人',
    lead: '面向音乐制作人的练耳训练与制作工具合集。无需安装或注册，在浏览器中即可直接使用。',
    ctaTrain: '开始训练',
    ctaTools: '浏览工具',
    trainHeading: '训练',
    toolsHeading: '工具',
    more: '查看全部',
  },

  category: {
    train: { title: '训练' },
    tools: { title: '工具' },
  },

  card: {
    ready: '可用',
    soon: '即将推出',
    soonAria: '{name}，即将推出',
  },

  tools: {
    frequency: { name: '正弦波频率辨识', desc: '在对数图上找出正弦波的频率' },
    panning: { name: '声像位置辨识', desc: '在 L100~R100 之间找出粉红噪声的位置' },
    'absolute-pitch': { name: '绝对音感训练', desc: '不借助参考音辨认音名' },
    timbre: { name: '乐器音色辨识', desc: '听短乐句辨认乐器' },
    'eq-band': { name: 'EQ 频段辨识', desc: '用耳朵找出被提升或衰减的频段' },
    'loudness-diff': { name: '音量差辨识', desc: '以 dB 为单位判断两个声音的音量差' },
    'string-position': { name: '弦乐器指板位置、双音奏法判定', desc: '确认音的指板位置以及双音能否演奏' },
    'wind-fingering': { name: '管乐器指法', desc: '按音名查询各管乐器的指法' },
    'instrument-range': { name: '乐器音域、移调参考', desc: '一览管弦乐器的音域与移调' },
    'chord-finder': { name: '和弦识别', desc: '根据输入的音找出和弦名称' },
    'bpm-ms': { name: 'BPM ↔ ms 计算器', desc: '将延迟、混响时间换算为音符时值' },
    'freq-note': { name: '频率 ↔ 音名 转换', desc: '在 Hz、音名与 cent 偏差之间相互转换' },
    'loudness-meter': { name: '响度表', desc: '测量音频文件的 LUFS 与真峰值' },
  },

  toolPage: {
    notFoundTitle: '工具不存在',
    notFoundBody: '请检查地址。',
    soonTitle: '即将推出',
    soonBody: '此工具仍在制作中。',
    backToList: '返回{category}列表',
  },

  safety: {
    title: '播放前确认',
    items: ['请从较低的音量开始，再逐步调高。', '为了准确训练，建议使用耳机。', 'iPhone 需要关闭侧面的静音开关才能发出声音。'],
    confirm: '确认',
  },

  quiz: {
    difficulty: '难度',
    levels: { 1: '入门', 2: '初级', 3: '中级', 4: '高级', 5: '极难' },
    start: '开始一组',
    replay: '再听一次',
    play: '播放',
    playing: '播放中…',
    next: '下一题',
    finish: '查看结果',
    restart: '以相同难度重来',
    changeDifficulty: '更改难度',
    quit: '中止本组',
    question: '题目',
    progress: '{current} / {total}',
    score: '得分',
    streak: '连续答对',
    correct: '正确',
    wrong: '错误',
    yourAnswer: '你的答案',
    answer: '正确答案',
    error: '误差',
    tolerance: '容许范围',
    shortcuts: '再听一次: Space\n下一题: Enter',
    answerPrompt: '请听声音后点击图表。',
    resultTitle: '本组结果',
    accuracy: '正确率',
    meanError: '平均误差',
    best: '最佳记录',
    recent: '最近记录',
    newBest: '刷新最佳记录',
    noRecord: '暂无记录',
    recordLine: '{correct}/{total}，平均误差 {error}',
    recordsHeading: '{level}记录',
    changeLocked: '一组进行中无法更改难度。',
  },

  frequency: {
    intro: '播放 2 秒正弦波。请在对数图上点击它的频率。',
    rangeLine: '出题范围 {lo} ~ {hi}（所有难度相同），容许范围 ±{tol} cent',
    graphLabel: '频率答题图（20Hz~20kHz，对数刻度）',
    keyboardHint: '键盘: ←/→ 移动（Shift: 大步），Enter 提交',
    hover: '{value}',
    yourPick: '你的答案',
    target: '正确答案',
    errorCents: '{value} cent',
    errorHz: '{value} Hz',
    notices: {
      speakers: '笔记本电脑和手机扬声器可能难以播放 100Hz 以下的声音。',
      highFreq: '高频正弦波容易使耳朵疲劳。请保持较低音量，并务必适当休息。',
    },
  },

  panning: {
    intro: '在 L100~R100 之间的随机位置播放 2 秒粉红噪声。请在横条上点击你听到的位置。',
    toleranceLine: '容许范围 ±{tol}',
    edgeBonusOn: '边缘补偿开启（|位置| > 70 时容许范围 ×1.25）',
    edgeBonusOff: '边缘补偿关闭',
    edgeBonusToggle: '边缘补偿',
    barLabel: '声像答题横条（L100 ~ C ~ R100）',
    keyboardHint: '键盘: ←/→ 移动（Shift: 大步），Enter 提交',
    headphoneTitle: '耳机检查',
    headphoneDesc: '请先确认左右声道是否正确。',
    leftOnly: '仅左声道',
    rightOnly: '仅右声道',
    source: '音源',
    sources: { pink: '粉红噪声' },
    errRight: '偏右 {value}',
    errLeft: '偏左 {value}',
    errNone: '完全一致',
    notices: {
      panLaw: '浏览器声像器采用 equal-power（-3dB）方式，可能与 DAW 的声像法则有所不同。',
      deviceFx: '请关闭设备的 EQ、空间音频、杜比全景声等效果。开启时无法准确判断位置。',
      loudness: '为防止通过音量推测位置，每道题的整体音量会在 ±1.5dB 范围内随机变化。',
    },
  },

  settings: {
    title: '设置',
    audio: '音频',
    volumeHelp: '适用于所有工具。请务必从较低的音量开始。',
    appearance: '显示',
    themeLabel: '主题',
    training: '训练',
    panEdgeBonus: '声像: 边缘容许范围补偿',
    panEdgeBonusHelp: '当正确位置在 L70/R70 之外时，容许范围放宽为 1.25 倍。',
    data: '数据',
    resetRecords: '删除全部训练记录',
    resetConfirm: '将删除全部训练记录，且无法恢复。是否继续？',
    resetDone: '记录已删除。',
    resetSafety: '再次显示首次播放提示',
    resetSafetyDone: '下次播放时将再次显示提示。',
    storageNote: '设置和记录仅保存在本地，不会发送到服务器。',
  },

  about: {
    title: '关于',
    headline: '训练造就人。',
    intro: [
      '面向音乐制作人的练耳训练与制作工具合集。',
      '无需安装或注册，在浏览器中即可直接免费使用。',
      '每天练一点耳朵，逐步建立自己的制作标准。',
    ],
    notesHeading: '须知',
    ears: {
      title: '请务必爱护你的耳朵。',
      body: [
        '开始时请将音量调低，尤其不要长时间收听高频正弦波。',
        '为了准确练耳，建议使用耳机，并关闭设备的 EQ 和立体声场增强功能。',
      ],
    },
    storage: {
      title: '记录仅保存在浏览器中。',
      body: [
        '训练得分和设置仅保存在当前设备的浏览器中，不会发送到服务器。',
        '如果清除浏览器数据或更换设备、浏览器，记录将无法延续。',
        '不使用任何访客追踪工具。',
      ],
    },
    reference: {
      title: '工具仅供参考。',
      body: [
        '指法、指板位置、双音奏法判定等结果均按一般标准计算。',
        '实际结果可能因乐器、演奏者和演奏风格而异，重要工作请直接与演奏者确认。',
      ],
    },
    envHeading: '推荐环境',
    env: [
      '建议使用最新版本的 Chrome 或 Edge 浏览器。',
      '**Safari 以及 iOS、iPadOS 环境不支持 MIDI 键盘输入。** 在这些环境中请使用屏幕键盘。',
    ],
    makerHeading: '制作',
    makerName: 'UnluXidDream',
    makerRoles: '作曲家、工程师、Vibe Coder',
    youtube: { label: 'YouTube', desc: '如果对你有帮助，欢迎听听我的音乐。' },
    kofi: { label: 'Ko-fi', desc: '如果**很**有帮助，欢迎请我喝杯咖啡以示支持。' },
    reportHeading: '问题反馈',
    reportLabel: 'GitHub Issues',
    reportDesc: '欢迎在 GitHub 上反馈问题或改进建议。',
    contactHeading: '工作委托',
    contactLabel: 'unluxiddream@naver.com',
    contactDesc: '工作委托请通过邮件联系。',
    creditHeading: '鸣谢',
    credit: '© 2026 UnluXidDream',
    newWindow: '（新窗口）',
  },

  notFound: {
    title: '找不到页面',
    body: '地址可能已变更，或页面不存在。',
    home: '返回首页',
  },

  footer: {
    brandAlias: '恩路西德工具箱',
    copy: '© {year} UnluXidDream. All rights reserved.',
    social: '社交链接',
    newWindow: '（新窗口）',
  },
}
