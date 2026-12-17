import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useBulk } from '../context/BulkContext';
import { formatPrice, percent } from '../lib/format';
import { BULK, bulkRate, roundMoney } from '../lib/rules';
import OrderModal from '../components/OrderModal';
import Messages from '../components/Messages';
import './Features.css';

// Business space: approval status, and the bulk order being prepared
export default function Business() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { user } = useAuth();
  const bulk = useBulk();
  const [ordering, setOrdering] = useState(false);
  const [notice, setNotice] = useState('');

  const count = bulk.items.length;
  const subtotal = roundMoney(bulk.items.reduce((sum, p) => sum + p.price, 0));
  const rate = bulkRate(count);
  const discount = roundMoney(subtotal * rate);
  const nextTier = [...BULK.tiers].reverse().find((tier) => tier.min > count);
  const canOrder = count >= BULK.minPieces && count <= BULK.maxPieces;

  return (
    <section className="business">
      <header className="boxes__head">
        <p className="boxes__eyebrow">{user.company?.name}</p>
        <h1 className="boxes__title">{t('business.title')}</h1>
      </header>

      {user.businessStatus !== 'approved' ? (
        <div className={`business__status business__status--${user.businessStatus}`}>
          <h2>{t(`business.status.${user.businessStatus}.title`)}</h2>
          <p>{t(`business.status.${user.businessStatus}.text`)}</p>
        </div>
      ) : (
        <div className="business__layout">
          <div>
            {notice && <p className="auth__error" role="alert">{notice}</p>}
            {count === 0 ? (
              <div className="myorders__empty">
                <p className="myorders__empty-title">{t('business.empty')}</p>
                <p className="myorders__muted">{t('business.emptyHint', { min: BULK.minPieces })}</p>
                <div className="myorders__ctas">
                  <Link to="/women" className="btn btn--dark">{t('nav.women')}</Link>
                  <Link to="/men" className="btn btn--outline">{t('nav.men')}</Link>
                </div>
              </div>
            ) : (
              <ul className="business__list">
                {bulk.items.map((p) => (
                  <li key={p.id}>
                    <Link to={`/product/${p.id}`}>{p.image && <img src={p.image} alt="" loading="lazy" />}</Link>
                    <div>
                      <span className="pcard__brand">{p.brand}</span>
                      <Link to={`/product/${p.id}`} className="pcard__name">{p.name}</Link>
                      <span className="pcard__meta">{formatPrice(p.price, lang)}{p.size && <span className="pcard__size">{p.size}</span>}</span>
                    </div>
                    <button type="button" className="ocard__link" onClick={() => bulk.remove(p.id)}>{t('business.remove')}</button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <aside className="business__summary">
            <h2 className="messages__title">{t('business.summary')}</h2>
            <dl className="omodal__summary">
              <dt>{t('business.piecesCount', { count })}</dt><dd>{formatPrice(subtotal, lang)}</dd>
              <dt>{t('business.discount', { rate: percent(rate) })}</dt><dd>− {formatPrice(discount, lang)}</dd>
              <dt className="omodal__total">{t('order.total')}</dt><dd className="omodal__total">{formatPrice(subtotal - discount, lang)}</dd>
            </dl>
            {nextTier && <p className="fidelity__muted">{t('business.nextTier', { count: nextTier.min - count, rate: percent(nextTier.rate) })}</p>}
            <button className="btn btn--dark product__cta" disabled={!canOrder} onClick={() => { setNotice(''); setOrdering(true); }}>
              {t('business.order')}
            </button>
            <table className="business__tiers">
              <caption>{t('business.tiersTitle')}</caption>
              <tbody>
                {[...BULK.tiers].reverse().map((tier) => (
                  <tr key={tier.min} className={rate === tier.rate ? 'is-active' : ''}>
                    <td>{t('business.tierPieces', { count: tier.min })}</td>
                    <td>−{percent(tier.rate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </aside>
        </div>
      )}

      <Messages />

      {ordering && (
        <OrderModal
          title={t('business.orderTitle')}
          pieces={bulk.items}
          request={{ productIds: bulk.items.map((p) => p.id) }}
          discount={discount}
          discountLabel={t('business.discount', { rate: percent(rate) })}
          onClose={() => setOrdering(false)}
          onOrdered={() => bulk.clear()}
          onUnavailable={(data) => {
            // Take the pieces that sold meanwhile out of the list
            if (data?.ids) bulk.removeMany(data.ids);
            setOrdering(false);
            setNotice(t('business.someSold'));
          }}
        />
      )}
    </section>
  );
}
