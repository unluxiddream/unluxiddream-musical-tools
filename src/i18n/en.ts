import type { Strings } from './ko'

/**
 * English strings. Same structure as ko.ts (enforced by the Strings type).
 * Tone: concise and direct. Instructions use the imperative; warnings may use "please".
 */
export const en: Strings = {
  meta: {
    siteName: 'unluxidTOOLS',
    description:
      'Ear training and studio utilities for music producers. Find sine wave frequencies, locate pan positions and more, free in your browser.',
  },

  langMenu: {
    label: 'Language',
    button: 'Select language (current: {name})',
  },

  common: {
    close: 'Close',
    back: 'Back',
    soon: 'Coming soon',
    open: 'Open',
    skipToContent: 'Skip to content',
    loading: 'Loading…',
    loadError: 'Failed to load the tool. Check your network connection and reload the page.',
    reload: 'Reload',
  },

  nav: {
    // 상단 탭은 좁은 화면(360px)에 들어가도록 짧게. 페이지 제목은 category.train.title('Training')
    train: 'Train',
    tools: 'Tools',
    about: 'About',
    devSite: 'Developer website',
    devGithub: 'Developer GitHub',
    menu: 'Menu',
    mainNav: 'Main menu',
    home: 'unluxidTOOLS home',
  },

  theme: {
    toLight: 'Switch to light mode',
    toDark: 'Switch to dark mode',
    light: 'Light',
    dark: 'Dark',
  },

  volume: {
    label: 'Master volume',
    mute: 'Mute',
    unmute: 'Unmute',
    open: 'Open volume control',
  },

  home: {
    eyebrow: 'Ear training & studio utilities',
    title: 'Training maketh man',
    lead: 'Ear training and studio utilities for music producers. No installation or sign-up required. Use them right in your browser.',
    ctaTrain: 'Start training',
    ctaTools: 'Browse tools',
    trainHeading: 'Training',
    toolsHeading: 'Tools',
    more: 'View all',
  },

  category: {
    train: { title: 'Training' },
    tools: { title: 'Tools' },
  },

  card: {
    ready: 'Available',
    soon: 'Coming soon',
    soonAria: '{name}, coming soon',
  },

  tools: {
    frequency: { name: 'Sine Frequency Finder', desc: 'Find the frequency of a sine wave on a log graph' },
    panning: { name: 'Pan Position Finder', desc: 'Locate pink noise between L100 and R100' },
    'absolute-pitch': { name: 'Absolute Pitch Training', desc: 'Name notes without a reference tone' },
    timbre: { name: 'Instrument Timbre Quiz', desc: 'Identify the instrument from a short phrase' },
    'eq-band': { name: 'EQ Band Quiz', desc: 'Find the boosted or cut band by ear' },
    'loudness-diff': { name: 'Loudness Difference Quiz', desc: 'Guess the level difference between two sounds in dB' },
    'string-position': {
      name: 'String Positions, Double Stop Checker',
      desc: 'Check fingerboard positions and whether a double stop is playable',
    },
    'wind-fingering': { name: 'Wind Instrument Fingerings', desc: 'Look up fingerings by note name for each wind instrument' },
    'instrument-range': {
      name: 'Instrument Range, Transposition Reference',
      desc: 'Ranges and transpositions of orchestral instruments at a glance',
    },
    'chord-finder': { name: 'Chord Finder', desc: 'Name the chord from the notes you enter' },
    'bpm-ms': { name: 'BPM ↔ ms Calculator', desc: 'Convert delay and reverb times to note lengths' },
    'freq-note': { name: 'Frequency ↔ Note Converter', desc: 'Convert between Hz, note names and cent offsets' },
    'loudness-meter': { name: 'Loudness Meter', desc: 'Measure LUFS and true peak of an audio file' },
  },

  toolPage: {
    notFoundTitle: 'Tool not found',
    notFoundBody: 'Check the address and try again.',
    soonTitle: 'Coming soon',
    soonBody: 'This tool is still in development.',
    backToList: 'Back to {category}',
  },

  safety: {
    title: 'Before you listen',
    items: [
      'Start with a low volume and raise it gradually.',
      'Headphones are recommended for accurate training.',
      'On iPhone, turn off the silent switch on the side to hear sound.',
    ],
    confirm: 'OK',
  },

  quiz: {
    difficulty: 'Difficulty',
    levels: { 1: 'Easiest', 2: 'Easy', 3: 'Medium', 4: 'Hard', 5: 'Hardest' },
    start: 'Start set',
    replay: 'Replay',
    play: 'Play',
    playing: 'Playing…',
    next: 'Next',
    finish: 'See results',
    restart: 'Retry this difficulty',
    changeDifficulty: 'Change difficulty',
    quit: 'Quit set',
    question: 'Question',
    progress: '{current} / {total}',
    score: 'Score',
    streak: 'Streak',
    correct: 'Correct',
    wrong: 'Wrong',
    yourAnswer: 'Your answer',
    answer: 'Answer',
    error: 'Error',
    tolerance: 'Tolerance',
    shortcuts: 'Replay: Space\nNext: Enter',
    answerPrompt: 'Listen, then click the graph.',
    resultTitle: 'Results',
    accuracy: 'Accuracy',
    meanError: 'Mean error',
    best: 'Best',
    recent: 'Recent',
    newBest: 'New best',
    noRecord: 'No records yet',
    recordLine: '{correct}/{total}, mean error {error}',
    recordsHeading: '{level} records',
    changeLocked: 'Difficulty cannot be changed during a set.',
  },

  frequency: {
    intro: 'A sine wave plays for 2 seconds. Click its frequency on the log graph.',
    rangeLine: 'Range {lo} ~ {hi} (all difficulties), tolerance ±{tol} cent',
    graphLabel: 'Frequency answer graph (20 Hz to 20 kHz, log scale)',
    keyboardHint: 'Keyboard: ←/→ to move (Shift: larger steps), Enter to submit',
    hover: '{value}',
    yourPick: 'Your answer',
    target: 'Answer',
    errorCents: '{value} cent',
    errorHz: '{value} Hz',
    notices: {
      speakers: 'Laptop and phone speakers may not reproduce frequencies below 100 Hz.',
      highFreq: 'High-frequency sine waves cause ear fatigue. Keep the volume low and always take breaks.',
    },
  },

  panning: {
    intro: 'Pink noise plays for 2 seconds at a random position between L100 and R100. Click where you hear it on the bar.',
    toleranceLine: 'Tolerance ±{tol}',
    edgeBonusOn: 'Edge bonus on (tolerance ×1.25 when |position| > 70)',
    edgeBonusOff: 'Edge bonus off',
    edgeBonusToggle: 'Edge bonus',
    barLabel: 'Pan answer bar (L100 ~ C ~ R100)',
    keyboardHint: 'Keyboard: ←/→ to move (Shift: larger steps), Enter to submit',
    headphoneTitle: 'Headphone check',
    headphoneDesc: 'Make sure left and right are playing correctly first.',
    leftOnly: 'Left only',
    rightOnly: 'Right only',
    source: 'Source',
    sources: { pink: 'Pink noise' },
    errRight: '{value} to the right',
    errLeft: '{value} to the left',
    errNone: 'Exact match',
    notices: {
      panLaw: 'The browser panner uses an equal-power (-3 dB) law, so it may differ slightly from your DAW’s pan law.',
      deviceFx:
        'Turn off device effects such as EQ, spatial audio and Dolby Atmos. With them on, positions cannot be judged accurately.',
      loudness: 'To prevent guessing by loudness, the overall level changes randomly within ±1.5 dB for each question.',
    },
  },

  settings: {
    title: 'Settings',
    audio: 'Audio',
    volumeHelp: 'Applies to all tools. Please always start at a low volume.',
    appearance: 'Display',
    themeLabel: 'Theme',
    training: 'Training',
    panEdgeBonus: 'Panning: edge tolerance bonus',
    panEdgeBonusHelp: 'When the answer lies beyond L70/R70, the tolerance is widened by 1.25×.',
    data: 'Data',
    resetRecords: 'Delete all training records',
    resetConfirm: 'This deletes all training records and cannot be undone. Continue?',
    resetDone: 'Records deleted.',
    resetSafety: 'Show the first-play notice again',
    resetSafetyDone: 'The notice will appear the next time sound plays.',
    storageNote: 'Settings and records are stored locally only and are never sent to a server.',
  },

  about: {
    title: 'About',
    headline: 'Training maketh man.',
    intro: [
      'A collection of ear training and studio utilities for music producers.',
      'Free to use right in your browser, with no installation or sign-up.',
      'Train your ears a little every day and build your own standards for your work.',
    ],
    notesHeading: 'Good to know',
    ears: {
      title: 'Please take care of your ears.',
      body: [
        'Start with a low volume, and avoid listening to high-frequency sine waves for long periods.',
        'Headphones are recommended for accurate ear training. Turning off device EQ and spatial audio features is also recommended.',
      ],
    },
    storage: {
      title: 'Records are stored only in your browser.',
      body: [
        'Training scores and settings are stored only in the browser of the device you are using and are never sent to a server.',
        'If you clear your browser data or switch to another device or browser, your records will not carry over.',
        'No visitor tracking tools are used.',
      ],
    },
    reference: {
      title: 'Tools are for reference.',
      body: [
        'Results such as fingerings, fingerboard positions and double stop checks are calculated from general standards.',
        'Actual results may vary by instrument, player and playing style, so for important work, please confirm with the performer.',
      ],
    },
    envHeading: 'Recommended environment',
    env: [
      'The latest version of Chrome or Edge is recommended.',
      '**MIDI keyboard input is not supported in Safari or on iOS and iPadOS.** In those environments, please use the on-screen keyboard.',
    ],
    makerHeading: 'Made by',
    makerName: 'UnluXidDream',
    makerRoles: 'Composer, engineer, vibe coder',
    youtube: { label: 'YouTube', desc: 'If this helped, please give my music a listen.' },
    kofi: { label: 'Ko-fi', desc: 'If this helped **a lot**, you can support me with a coffee.' },
    reportHeading: 'Report a bug',
    reportLabel: 'GitHub Issues',
    reportDesc: 'Please leave bug reports and suggestions on GitHub.',
    contactHeading: 'Work inquiries',
    contactLabel: 'unluxiddream@naver.com',
    contactDesc: 'Please send work inquiries by email.',
    creditHeading: 'Credits',
    credit: '© 2026 UnluXidDream',
    newWindow: '(new window)',
  },

  notFound: {
    title: 'Page not found',
    body: 'The address may have changed, or the page does not exist.',
    home: 'Go to home',
  },

  footer: {
    brandAlias: '/ʌnˈluːsɪd tuːlz/',
    copy: '© {year} UnluXidDream. All rights reserved.',
    social: 'Social links',
    newWindow: '(new window)',
  },
}
