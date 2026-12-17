import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, localeOf } from '../lib/api';
import { formatPrice } from '../lib/format';
import { LOYALTY, pointsValue } from '../lib/rules';
import { useAuth } from '../context/AuthContext';
import Messages from '../components/Messages';
import './Features.css';

export default function FidelityCard() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { user, refreshUser } = useAuth();
  const [card, setCard] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/me/loyalty').then(setCard).catch(() => setError(t('order.errors.generic')));
    refreshUser(); // keep the balance in the menu up to date
  }, [t, refreshUser]);

  const fmt = new Intl.DateTimeFormat(localeOf(lang), { dateStyle: 'medium' });
  const memberNo = user.id.slice(-8).toUpperCase().replace(/(.{4})/, '$1 ');
  const progress = card?.next ? Math.min(100, (card.lifetimePoints / card.next.min) * 100) : 100;

  return (
    <section className="fidelity">
      <header className="boxes__head">
        <p className="boxes__eyebrow">{t('fidelity.eyebrow')}</p>
        <h1 className="boxes__title">{t('fidelity.title')}</h1>
      </header>

      {error && <p className="auth__error" role="alert">{error}</p>}

      <div className="fidelity__layout">
        <div>
          <div className={`vcard vcard--${card?.tier || 'classic'}`} aria-label={t('fidelity.title')}>
            <div className="vcard__top">
              <span className="vcard__logo">LS<span>STORE</span></span>
              <span className="vcard__tier">{card ? t(`fidelity.tiers.${card.tier}`) : '…'}</span>
            </div>
            <div className="vcard__points">
              <span className="vcard__number">{card ? Math.max(0, card.points) : '–'}</span>
              <span className="vcard__label">{t('fidelity.points')}</span>
            </div>
            <div className="vcard__bottom">
              <span>{user.firstName} {user.lastName}</span>
              <span dir="ltr">{memberNo}</span>
            </div>
          </div>

          {card && (
            <div className="fidelity__status">
              <p>{t('fidelity.worth', { value: formatPrice(pointsValue(Math.max(0, card.points)), lang) })}</p>
              {card.next ? (
                <>
                  <div className="fidelity__bar" role="progressbar" aria-valuemin={0} aria-valuemax={card.next.min} aria-valuenow={card.lifetimePoints}>
                    <span style={{ width: `${progress}%` }} />
                  </div>
                  <p className="fidelity__muted">
                    {t('fidelity.toNext', { count: card.next.min - card.lifetimePoints, tier: t(`fidelity.tiers.${card.next.key}`) })}
                  </p>
                </>
              ) : (
                <p className="fidelity__muted">{t('fidelity.topTier')}</p>
              )}
            </div>
          )}

          <div className="fidelity__how">
            <h2>{t('fidelity.howTitle')}</h2>
            <ol>
              <li>{t('fidelity.how1', { count: LOYALTY.pointsPerDinar })}</li>
              <li>{t('fidelity.how2')}</li>
              <li>{t('fidelity.how3', { points: LOYALTY.redeemStep, value: formatPrice(LOYALTY.redeemValue, lang) })}</li>
            </ol>
            <Link to="/boxes" className="btn btn--outline">{t('fidelity.shop')}</Link>
          </div>
        </div>

        <div>
          <Messages />
          <section className="fidelity__history">
            <h2 className="messages__title">{t('fidelity.history')}</h2>
            {!card ? (
              <p className="fidelity__muted">{t('auth.loading')}</p>
            ) : card.history.length === 0 ? (
              <p className="fidelity__muted">{t('fidelity.noHistory')}</p>
            ) : (
              <ul>
                {card.history.map((h) => (
                  <li key={h.id}>
                    <span>
                      {t(`fidelity.reasons.${h.reason}`)}
                      <time>{fmt.format(new Date(h.createdAt))}</time>
                    </span>
                    <strong className={h.points > 0 ? 'is-plus' : 'is-minus'} dir="ltr">{h.points > 0 ? '+' : ''}{h.points}</strong>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}
