import { useId, useMemo, useState, type MouseEvent } from 'react'
import { DICTIONARIES, fmt, useLang, useStrings } from '../i18n'
import { CATEGORIES, groupsIn, toolsInGroup, TOOLS, type GroupId, type ToolCategory, type ToolEntry } from '../tools/registry'
import { hasQuery, searchTools } from '../tools/search'
import { ToolGrid } from './ToolCard'
import { Icon } from './ui/Icon'
import s from './ToolBrowser.module.css'

export function ToolBrowser({ category }: { category: ToolCategory }) {
  const strings = useStrings()
  const lang = useLang()
  const t = strings.search
  const inputId = useId()
  const [query, setQuery] = useState('')
  const searching = hasQuery(query)

  const results = useMemo(
    () => (searching ? searchTools(TOOLS, query, lang, strings, DICTIONARIES.ko) : []),
    [searching, query, lang, strings],
  )

  return (
    <div className={s.browser}>
      <div className={s.search} role="search">
        <label htmlFor={inputId} className="visually-hidden">
          {t.label}
        </label>
        <Icon name="search" size={20} className={s.searchIcon} />
        <input
          id={inputId}
          type="search"
          className={s.input}
          value={query}
          placeholder={t.placeholder}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && query) {
              e.preventDefault()
              setQuery('')
            }
          }}
        />
        {query && (
          <button type="button" className={s.clear} onClick={() => setQuery('')} aria-label={t.clear} title={t.clear}>
            <Icon name="close" size={18} />
          </button>
        )}
      </div>

      <p className="visually-hidden" role="status">
        {searching ? fmt(t.count, { n: results.length }) : ''}
      </p>

      {searching ? <SearchResults results={results} query={query.trim()} /> : <Groups category={category} />}
    </div>
  )
}

function SearchResults({ results, query }: { results: ToolEntry[]; query: string }) {
  const strings = useStrings()
  const t = strings.search
  if (results.length === 0) {
    return (
      <div className={s.empty}>
        <p className={s.emptyTitle}>{fmt(t.noResults, { query })}</p>
        <p>{t.noResultsHint}</p>
      </div>
    )
  }
  return (
    <div className={s.sections}>
      {CATEGORIES.map((cat) => {
        const list = results.filter((r) => r.category === cat)
        if (list.length === 0) return null
        return (
          <section key={cat} className={s.section} aria-labelledby={`result-${cat}`}>
            <h2 id={`result-${cat}`} className={s.heading}>
              {strings.category[cat].title}
            </h2>
            <ToolGrid tools={list} />
          </section>
        )
      })}
    </div>
  )
}

function Groups({ category }: { category: ToolCategory }) {
  const strings = useStrings()
  const groups = groupsIn(category)

  const jump = (e: MouseEvent<HTMLAnchorElement>, id: GroupId) => {
    const target = document.getElementById(id)
    if (!target) return
    e.preventDefault()
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    target.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
  }

  return (
    <>
      {groups.length > 1 && (
        <nav className={s.nav} aria-label={strings.search.groupNav}>
          <ul className={s.chips}>
            {groups.map((g) => (
              <li key={g.id}>
                <a href={`#${g.id}`} className={s.chip} onClick={(e) => jump(e, g.id)}>
                  <Icon name={g.icon} size={16} />
                  {strings.groups[g.id]}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div className={s.sections}>
        {groups.map((g) => (
          <section key={g.id} id={g.id} className={s.section} aria-labelledby={`group-${g.id}`}>
            <h2 id={`group-${g.id}`} className={s.groupHeading} tabIndex={-1}>
              <span className={s.groupIcon}>
                <Icon name={g.icon} size={20} />
              </span>
              {strings.groups[g.id]}
            </h2>
            <ToolGrid tools={toolsInGroup(g.id)} />
          </section>
        ))}
      </div>
    </>
  )
}
