import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function About() {
  const { t } = useTranslation();
  const pillars = t('about.pillars', { returnObjects: true });
  const story = t('about.story', { returnObjects: true });
  return (
    <article className="about">
      <header className="about__intro">
        <p className="about__eyebrow">{t('about.eyebrow')}</p>
        <h1 className="about__title">{t('about.title')}</h1>
        <p className="about__lead">{t('about.lead')}</p>
      </header>

      <figure className="about__image">
        <picture>
          <source srcSet="/images/about.webp" type="image/webp" />
          <img src="/images/about.jpg" alt={t('about.alt')} width="2560" height="1706" loading="lazy" />
        </picture>
      </figure>

      <section className="about__story">
        <img className="about__rack" src="/images/rack.png" alt={t('about.rackAlt')} width="389" height="403" loading="lazy" />
        <div className="about__story-text">
          <h2>{t('about.storyTitle')}</h2>
          {story.map((para) => <p key={para}>{para}</p>)}
        </div>
      </section>

      <section className="about__pillars">
        {pillars.map((p, i) => (
          <div key={p.title} className="about__pillar">
            <span className="about__num">0{i + 1}</span>
            <h2>{p.title}</h2>
            <p>{p.text}</p>
          </div>
        ))}
      </section>

      <section className="about__closing">
        <p>{t('about.closing')}</p>
        <Link to="/women" className="btn btn--dark">{t('about.cta')}</Link>
      </section>
    </article>
  );
}
