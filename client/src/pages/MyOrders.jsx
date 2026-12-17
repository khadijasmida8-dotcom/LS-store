import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { formatPrice } from '../lib/format';
import { api, localeOf } from '../lib/api';
import { estimateWindow } from '../lib/rules';
import { STAGES } from '../lib/tracking';
import Messages from '../components/Messages';
import './MyOrders.css';

export default function MyOrders() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/orders/mine')
      .then((data) => setOrders(data.orders))
      .catch(() => setError(t('order.errors.generic')));
  }, [user.id, t]);

  const lang = i18n.language;
  const fmt = new Intl.DateTimeFormat(localeOf(lang), { dateStyle: 'long' });
  const day = new Intl.DateTimeFormat(localeOf(lang), { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <section className="myorders">
      <header className="myorders__head">
        <h1 className="myorders__title">{t('myOrders.title')}</h1>
        {orders && orders.length > 0 && <p className="myorders__count">{t('myOrders.count', { count: orders.length })}</p>}
      </header>

      <Messages limit={3} />

      {error && <p className="auth__error" role="alert">{error}</p>}

      {orders === null && !error ? (
        <p className="myorders__muted">{t('auth.loading')}</p>
      ) : orders && orders.length === 0 ? (
        <div className="myorders__empty">
          <p className="myorders__empty-title">{t('myOrders.empty')}</p>
          <p className="myorders__muted">{t('myOrders.emptyHint')}</p>
          <div className="myorders__ctas">
            <Link to="/women" className="btn btn--dark">{t('nav.women')}</Link>
            <Link to="/men" className="btn btn--outline">{t('nav.men')}</Link>
          </div>
        </div>
      ) : (
        <div className="myorders__list">
          {(orders || []).map((o) => {
            const cancelled = o.status === 'cancelled';
            const first = o.items?.[0] || {};
            const more = (o.items?.length || 1) - 1;
            const title = o.kind === 'box' ? o.boxName : first.name;
            return (
              <article key={o.id} className={`morder ${cancelled ? 'is-cancelled' : ''}`}>
                <Link to={`/product/${first.product}`} className="morder__media">
                  {first.image && <img src={first.image} alt={first.name} loading="lazy" />}
                </Link>

                <div className="morder__main">
                  <div className="morder__top">
                    <span className="morder__date">{t('myOrders.orderedOn', { date: fmt.format(new Date(o.createdAt)) })}</span>
                    {o.kind !== 'piece' && <span className="morder__status">{t(`myOrders.kinds.${o.kind}`)}</span>}
                    {cancelled && <span className="morder__status morder__status--cancelled">{t('myOrders.statuses.cancelled')}</span>}
                  </div>

                  <span className="morder__brand">{o.kind === 'box' ? t('boxes.pieces', { count: o.items.length }) : first.brand}</span>
                  <span className="morder__name">{title}{o.kind !== 'box' && more > 0 && <em className="morder__more"> {t('myOrders.more', { count: more })}</em>}</span>
                  {o.items?.length > 1 && (
                    <ul className="morder__lines">
                      {o.items.map((l) => (
                        <li key={l.product}><Link to={`/product/${l.product}`}>{l.brand} · {l.name}</Link><span>{formatPrice(l.price, lang)}</span></li>
                      ))}
                    </ul>
                  )}
                  <span className="morder__meta">
                    <strong>{formatPrice(o.total, lang)}</strong>
                    {o.items?.length === 1 && first.size && <> · {t('products.size')} {first.size}</>}
                    {o.discount > 0 && <> · {t('myOrders.saved', { amount: formatPrice(o.discount, lang) })}</>}
                    {o.pointsUsed > 0 && <> · {t('myOrders.pointsUsed', { count: o.pointsUsed })}</>}
                  </span>
                  {o.pointsEarned > 0 && <span className="morder__points">★ {t('myOrders.pointsEarned', { count: o.pointsEarned })}</span>}

                  {!cancelled && (
                    <div className="morder__track">
                      <ol className="morder__steps" aria-label={t('myOrders.progress')}>
                        {STAGES.map((stage, i) => (
                          <li key={stage} className={i <= STAGES.indexOf(o.status) ? 'is-done' : ''}>{t(`tracking.stages.${stage}`)}</li>
                        ))}
                      </ol>
                      {o.status !== 'delivered' && (
                        <p className="morder__eta">
                          {o.status === 'shipped'
                            ? t('myOrders.onTheWay')
                            : t('myOrders.expected', { date: day.format(o.delivery?.windowFrom ? new Date(o.delivery.windowFrom) : estimateWindow(new Date(o.createdAt)).to) })}
                        </p>
                      )}
                      <Link to={`/my-orders/${o.id}/track`} className={`btn ${o.status === 'shipped' ? 'btn--dark' : 'btn--outline'} morder__trackbtn`}>
                        {o.status === 'shipped' ? t('tracking.followLive') : t('tracking.open')}
                      </Link>
                    </div>
                  )}

                  {!cancelled && o.status === 'new' && (
                    <p className="morder__callnote" role="status">
                      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg>
                      <span>{t('myOrders.callNote')}</span>
                    </p>
                  )}

                  <dl className="morder__delivery">
                    <dt>{t('myOrders.deliverTo')}</dt>
                    <dd>{o.fullName} · <span dir="ltr">{o.phone}</span><br />{o.address}</dd>
                  </dl>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
