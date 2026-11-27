import { Link } from 'react-router-dom'
import { fmt, useLangPath, useStrings } from '../i18n'
import { toolPath, toolText, type ToolEntry } from '../tools/registry'
import { Icon } from './ui/Icon'
import s from './ToolCard.module.css'

export function ToolCard({ tool }: { tool: ToolEntry }) {
  const strings = useStrings()
  const lp = useLangPath()
  const { name, desc } = toolText(strings, tool.id)
  const ready = tool.status === 'ready'

  const body = (
    <>
      <span className={s.icon}>
        <Icon name={tool.icon} size={22} />
      </span>
      <span className={s.text}>
        <span className={s.nameRow}>
          <span className={s.name}>{name}</span>
          {!ready && <span className={s.soon}>{strings.card.soon}</span>}
        </span>
        <span className={s.desc}>{desc}</span>
      </span>
      {ready && <Icon name="arrowRight" size={18} className={s.arrow} />}
      <span className={s.corner} aria-hidden="true" />
    </>
  )

  if (ready) {
    return (
      <Link to={lp(toolPath(tool))} className={`${s.card} ${s.ready}`}>
        {body}
      </Link>
    )
  }
  return (
    <div className={`${s.card} ${s.disabled}`} aria-label={fmt(strings.card.soonAria, { name })} role="group">
      {body}
    </div>
  )
}

export function ToolGrid({ tools }: { tools: ToolEntry[] }) {
  return (
    <ul className={s.grid}>
      {tools.map((t) => (
        <li key={t.id}>
          <ToolCard tool={t} />
        </li>
      ))}
    </ul>
  )
}
