import { Link } from 'react-router-dom'
import { ToolGrid } from '../components/ToolCard'
import { WaveHero } from '../components/WaveHero'
import { Icon } from '../components/ui/Icon'
import { useLangPath, useStrings } from '../i18n'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { featuredIn } from '../tools/registry'
import s from './HomePage.module.css'

export default function HomePage() {
  const t = useStrings().home
  const lp = useLangPath()
  useDocumentTitle()
  return (
    <>
      <section className={s.hero}>
        <div className={`container ${s.heroText}`}>
          <p className={s.eyebrow}>
            <span className={s.eyebrowBar} aria-hidden="true" />
            {t.eyebrow}
          </p>
          <h1 className={s.title}>
            {t.title.split('\n').map((line, i) => (
              <span key={i} className={s.line}>
                {line}
              </span>
            ))}
          </h1>
          <p className={s.lead}>{t.lead}</p>
          <div className={s.cta}>
            <Link to={lp('/train')} className={`${s.btn} ${s.primary}`}>
              {t.ctaTrain}
            </Link>
            <Link to={lp('/tools')} className={s.btn}>
              {t.ctaTools}
            </Link>
          </div>
        </div>
        <WaveHero />
      </section>

      <div className={`container ${s.sections}`}>
        <section aria-labelledby="home-train" className={s.section}>
          <div className={s.sectionHead}>
            <h2 id="home-train">{t.trainHeading}</h2>
            <Link to={lp('/train')} className={s.more}>
              {t.more} <Icon name="arrowRight" size={16} />
            </Link>
          </div>
          <ToolGrid tools={featuredIn('train')} />
        </section>

        <section aria-labelledby="home-tools" className={s.section}>
          <div className={s.sectionHead}>
            <h2 id="home-tools">{t.toolsHeading}</h2>
            <Link to={lp('/tools')} className={s.more}>
              {t.more} <Icon name="arrowRight" size={16} />
            </Link>
          </div>
          <ToolGrid tools={featuredIn('tools')} />
        </section>
      </div>
    </>
  )
}
