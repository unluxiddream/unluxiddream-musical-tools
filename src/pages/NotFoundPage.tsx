import { Link } from 'react-router-dom'
import { useLangPath, useStrings } from '../i18n'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import s from './Page.module.css'

export default function NotFoundPage() {
  const strings = useStrings()
  const lp = useLangPath()
  useDocumentTitle(strings.notFound.title)
  return (
    <div className={`container ${s.page}`}>
      <header className={s.head}>
        <h1 className={s.title}>{strings.notFound.title}</h1>
        <p className={s.lead}>{strings.notFound.body}</p>
      </header>
      <Link to={lp()}>{strings.notFound.home}</Link>
    </div>
  )
}
