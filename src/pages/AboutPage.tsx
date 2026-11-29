import { RichText } from '../components/RichText'
import { Icon } from '../components/ui/Icon'
import { useStrings } from '../i18n'
import { LINKS } from '../lib/links'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import s from './AboutPage.module.css'

function Paragraphs({ lines }: { lines: readonly string[] }) {
  return (
    <>
      {lines.map((line) => (
        <p key={line}>
          <RichText text={line} />
        </p>
      ))}
    </>
  )
}

function LinkRow({ href, label, desc, external = true }: { href: string; label: string; desc: string; external?: boolean }) {
  const t = useStrings().about
  return (
    <a
      className={s.link}
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener', 'aria-label': `${label} ${t.newWindow}` } : {})}
    >
      <span className={s.linkText}>
        <span className={s.linkLabel}>{label}</span>
        <span className={s.linkDesc}>
          <RichText text={desc} />
        </span>
      </span>
      <Icon name={external ? 'external' : 'arrowRight'} size={18} className={s.linkArrow} />
    </a>
  )
}

export default function AboutPage() {
  const t = useStrings().about
  useDocumentTitle(t.title)
  return (
    <div className={`container ${s.page}`}>
      <header className={s.head}>
        <h1 className={s.headline}>{t.headline}</h1>
        <div className={s.intro}>
          <Paragraphs lines={t.intro} />
        </div>
      </header>

      <section className={s.section} aria-labelledby="about-notes">
        <h2 id="about-notes" className={s.h2}>
          {t.notesHeading}
        </h2>
        <div className={s.notes}>
          <article className={`${s.note} ${s.danger}`}>
            <h3 className={s.h3}>
              <Icon name="alert" size={18} />
              {t.ears.title}
            </h3>
            <Paragraphs lines={t.ears.body} />
          </article>
          <article className={s.note}>
            <h3 className={s.h3}>{t.storage.title}</h3>
            <Paragraphs lines={t.storage.body} />
          </article>
          <article className={s.note}>
            <h3 className={s.h3}>{t.reference.title}</h3>
            <Paragraphs lines={t.reference.body} />
          </article>
        </div>
      </section>

      <section className={s.section} aria-labelledby="about-env">
        <h2 id="about-env" className={s.h2}>
          {t.envHeading}
        </h2>
        <div className={s.prose}>
          <Paragraphs lines={t.env} />
        </div>
      </section>

      <section className={s.section} aria-labelledby="about-maker">
        <h2 id="about-maker" className={s.h2}>
          {t.makerHeading}
        </h2>
        <div className={s.maker}>
          <p className={s.makerName}>
            <b>Unlu</b>Xid<b>D</b>ream
          </p>
          <p className={s.makerRoles}>{t.makerRoles}</p>
        </div>
        <div className={s.links}>
          <LinkRow href={LINKS.youtube} label={t.youtube.label} desc={t.youtube.desc} />
          <LinkRow href={LINKS.kofi} label={t.kofi.label} desc={t.kofi.desc} />
        </div>
      </section>

      <div className={s.twoCol}>
        <section className={s.section} aria-labelledby="about-report">
          <h2 id="about-report" className={s.h2}>
            {t.reportHeading}
          </h2>
          <div className={s.links}>
            <LinkRow href={LINKS.issues} label={t.reportLabel} desc={t.reportDesc} />
          </div>
        </section>

        <section className={s.section} aria-labelledby="about-contact">
          <h2 id="about-contact" className={s.h2}>
            {t.contactHeading}
          </h2>
          <div className={s.links}>
            <LinkRow href={`mailto:${LINKS.email}`} label={t.contactLabel} desc={t.contactDesc} external={false} />
          </div>
        </section>
      </div>

      <section className={s.section} aria-labelledby="about-credit">
        <h2 id="about-credit" className={s.h2}>
          {t.creditHeading}
        </h2>
        <p className={s.credit}>{t.credit}</p>
        <ul className={s.creditLibs}>
          {t.creditLibs.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
