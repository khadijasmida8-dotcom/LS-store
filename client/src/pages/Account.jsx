import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';

export default function Account() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  return (
    <section className="page">
      <h1 className="page__title">{t('auth.welcome', { name: user.firstName })}</h1>
      <p className="page__text">{t('pages.accountText', { email: user.email })}</p>
      {user.role === 'business' && (
        <p className="page__text">
          {t('pages.accountBusiness', { company: user.company?.name })} · {t(`business.status.${user.businessStatus}.title`)}
        </p>
      )}
      {user.role === 'customer' && (
        <p className="page__text">{t('pages.accountPoints', { count: Math.max(0, user.points || 0) })}</p>
      )}
      <div className="hero__ctas">
        {user.role === 'customer' && <Link to="/fidelity" className="btn btn--dark">{t('nav.fidelity')}</Link>}
        {user.role === 'business' && <Link to="/business" className="btn btn--dark">{t('nav.business')}</Link>}
        <Link to="/my-orders" className="btn btn--outline">{t('nav.myOrders')}</Link>
        <button className="btn btn--outline" onClick={logout}>{t('auth.logout')}</button>
      </div>
    </section>
  );
}
