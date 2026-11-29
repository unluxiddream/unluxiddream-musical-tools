import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { en } from '../src/i18n/en.ts'
import { ja } from '../src/i18n/ja.ts'
import { ko } from '../src/i18n/ko.ts'
import { LANG_META, LANGS, langPath, pageTitle } from '../src/i18n/langs.ts'
import { zh } from '../src/i18n/zh.ts'
import { TOOLS } from '../src/tools/registry.ts'

const ORIGIN = 'https://tools.unluxiddream.com'
const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const DICT = { ko, en, ja, zh }

const PAGES = [
  { path: '/', title: () => undefined, desc: (s) => s.meta.description, sitemap: true },
  { path: '/train', title: (s) => s.category.train.title, desc: (s) => s.meta.description, sitemap: true },
  { path: '/tools', title: (s) => s.category.tools.title, desc: (s) => s.meta.description, sitemap: true },
  { path: '/about', title: (s) => s.about.title, desc: (s) => s.about.intro.join(' '), sitemap: true },
  ...TOOLS.filter((t) => t.status === 'ready').map((t) => ({
    path: `/${t.category}/${t.id}`,
    title: (s) => s.tools[t.id].name,
    desc: (s, lang) => `${s.tools[t.id].desc}${lang === 'ja' || lang === 'zh' ? '。' : '. '}${s.meta.description}`,
    sitemap: true,
  })),
  ...TOOLS.filter((t) => t.status === 'ready' && t.subpaths).flatMap((t) =>
    t.subpaths.map((sub) => ({
      path: `/${t.category}/${t.id}/${sub.id}`,
      canonical: sub.ready ? undefined : `/${t.category}/${t.id}`,
      title: (s) => s.tools[t.id].name,
      desc: (s, lang) => `${s.tools[t.id].desc}${lang === 'ja' || lang === 'zh' ? '。' : '. '}${s.meta.description}`,
      sitemap: sub.ready,
      noindex: !sub.ready,
    })),
  ),
]

const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const url = (lang, path) => ORIGIN + langPath(lang, path)

function alternates(path) {
  return [
    ...LANGS.map((l) => `<link rel="alternate" hreflang="${LANG_META[l].htmlLang}" href="${url(l, path)}" />`),
    `<link rel="alternate" hreflang="x-default" href="${ORIGIN}/" />`,
  ]
}

function ogImage(lang) {
  const s = DICT[lang]
  return [
    `<meta property="og:image" content="${ORIGIN}/brand/og-${lang}.png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(`${s.meta.siteName}: ${s.home.title}`)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ]
}

function render(template, { htmlLang, title, desc, head }) {
  let html = template
    .replace(/<html lang="[^"]*"/, `<html lang="${htmlLang}"`)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(name="description"\s+content=")[^"]*(")/, `$1${esc(desc)}$2`)
  html = html.replace('</head>', `    ${head.join('\n    ')}\n  </head>`)
  return html
}

const template = readFileSync(join(DIST, 'index.html'), 'utf8')
let count = 0

for (const lang of LANGS) {
  const s = DICT[lang]
  for (const page of PAGES) {
    const title = pageTitle(s.meta.siteName, s.home.eyebrow, page.title(s))
    const desc = page.desc(s, lang)
    const head = [
      `<link rel="canonical" href="${url(lang, page.canonical ?? page.path)}" />`,
      ...(page.noindex ? ['<meta name="robots" content="noindex" />'] : []),
      ...alternates(page.path),
      `<meta property="og:type" content="website" />`,
      `<meta property="og:title" content="${esc(title)}" />`,
      `<meta property="og:description" content="${esc(desc)}" />`,
      `<meta property="og:url" content="${url(lang, page.path)}" />`,
      `<meta property="og:site_name" content="${esc(s.meta.siteName)}" />`,
      ...ogImage(lang),
    ]
    const out = join(DIST, langPath(lang, page.path), 'index.html')
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, render(template, { htmlLang: LANG_META[lang].htmlLang, title, desc, head }))
    count++
  }
}

writeFileSync(
  join(DIST, 'index.html'),
  render(template, {
    htmlLang: 'ko',
    title: pageTitle(ko.meta.siteName, ko.home.eyebrow),
    desc: ko.meta.description,
    head: [
      ...alternates('/'),
      `<meta property="og:type" content="website" />`,
      `<meta property="og:title" content="${esc(pageTitle(ko.meta.siteName, ko.home.eyebrow))}" />`,
      `<meta property="og:description" content="${esc(ko.meta.description)}" />`,
      `<meta property="og:url" content="${ORIGIN}/" />`,
      `<meta property="og:site_name" content="${esc(ko.meta.siteName)}" />`,
      ...ogImage('ko'),
    ],
  }),
)

const urls = LANGS.flatMap((lang) =>
  PAGES.filter((p) => p.sitemap).map((p) =>
    [
      '  <url>',
      `    <loc>${url(lang, p.path)}</loc>`,
      ...LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${LANG_META[l].htmlLang}" href="${url(l, p.path)}" />`),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${ORIGIN}/" />`,
      '  </url>',
    ].join('\n'),
  ),
)
writeFileSync(
  join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`,
)

console.log(`prerender: ${count} pages (${LANGS.length} languages × ${PAGES.length}), sitemap ${urls.length} urls`)
