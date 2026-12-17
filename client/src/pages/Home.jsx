import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function Home() {
  const { t } = useTranslation();
  return (
    <section className="hero">
      <picture className="hero__media">
        <source media="(max-width: 700px)" srcSet="/images/hero-mobile.webp" type="image/webp" />
        <source srcSet="/images/hero.webp" type="image/webp" />
        <img src="/images/hero.jpg" alt={t('home.alt')} width="2560" height="1707" fetchpriority="high" />
      </picture>
      <div className="hero__content">
        <p className="hero__eyebrow">{t('home.eyebrow')}</p>
        <h1 className="hero__title">{t('home.title')}</h1>
        <div className="hero__ctas">
          <Link to="/women" className="btn btn--white">{t('nav.women')}</Link>
          <Link to="/men" className="btn btn--light">{t('nav.men')}</Link>
        </div>
      </div>
    </section>
  );
}
