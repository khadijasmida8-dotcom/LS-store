import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminGet, adminSend } from './api';
import { formatPrice } from '../../lib/format';
import DeliveryAssign from './DeliveryAssign';

export const ORDER_STATUSES = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];

export default function Orders() {
  const { t, i18n } = useTranslation();
  const [orders, setOrders] = useState(null);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(null);

  const load = useCallback(
    () => adminGet('/orders').then(({ orders }) => setOrders(orders)).catch((err) => setError(err.message)),
    []
  );
  useEffect(() => { load(); }, [load]);

  const changeStatus = async (order, status) => {
    setSaving(order.id);
    setError('');
    try {
      const { order: updated } = await adminSend('PATCH', `/orders/${order.id}`, { status });
      setOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)));
      window.dispatchEvent(new Event('orders:changed'));
    } catch (err) {
      setError(err.message);
    }
    setSaving(null);
  };

  const markSold = async (order, sold) => {
    if (!sold && !window.confirm(t('orders.confirmUnsell'))) return;
    setSaving(order.id);
    setError('');
    try {
      await adminSend('PATCH', `/orders/${order.id}/sold`, { sold });
      // Other orders may share these pieces, so reload them all with their new shop status
      await load();
    } catch (err) {
      setError(err.message);
    }
    setSaving(null);
  };

  const locale = i18n.language === 'ar' ? 'ar-TN' : i18n.language === 'fr' ? 'fr-TN' : 'en-GB';
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const counts = (orders || []).reduce((acc, o) => ({ ...acc, [o.status]: (acc[o.status] || 0) + 1 }), {});
  const shown = (orders || []).filter((o) => filter === 'all' || o.status === filter);

  return (
    <>
      <header className="dash__head dash__head--row">
        <div>
          <p className="dash__eyebrow">{t('dashboard.eyebrow')}</p>
          <h1 className="dash__title">{t('dashboard.nav.orders')}</h1>
        </div>
      </header>

      {error && <p className="dash__error" role="alert">{error}</p>}

      {orders && orders.length > 0 && (
        <div className="dash__filters" role="tablist">
          {['all', 'new'].map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'is-active' : ''} onClick={() => setFilter(f)}>
              {f === 'all' ? t('products.filter.all') : t(`orders.statuses.${f}`)} <span>{f === 'all' ? orders.length : counts[f] || 0}</span>
            </button>
          ))}
        </div>
      )}

      {orders === null ? (
        <p className="dash__empty">{t('auth.loading')}</p>
      ) : orders.length === 0 ? (
        <div className="dash__empty-box">
          <p className="dash__empty-title">{t('dashboard.noOrders')}</p>
          <p className="dash__empty">{t('dashboard.ordersHint')}</p>
        </div>
      ) : shown.length === 0 ? (
        <p className="dash__empty">{t('orders.noneInFilter')}</p>
      ) : (
        <div className="ocards">
          {shown.map((o) => (
            <article key={o.id} className={`ocard ocard--${o.status}`}>
              <div className="ocard__top">
                <span className={`dash__status ostatus--${o.status}`}>{t(`orders.statuses.${o.status}`)}</span>
                <time className="ocard__date">{fmt.format(new Date(o.createdAt))}</time>
              </div>

              <div className="ocard__body">
                <div>
                  {o.kind !== 'piece' && (
                    <p className="ocard__kind-row">
                      <span className="ocard__kind">{t(`myOrders.kinds.${o.kind}`)}</span> {o.boxName}
                    </p>
                  )}
                  <div className="ocard__lines">
                    {o.items.map((l, i) => (
                      <div key={l.product || i} className="ocard__item">
                        {l.image && <img src={l.image} alt="" loading="lazy" />}
                        <div>
                          <span className="dash__pbrand">{l.brand} · {t(`products.types.${l.type}`, { defaultValue: l.type })}</span>
                          <strong className="dash__pname">{l.name}</strong>
                          <span className="ocard__price">
                            {formatPrice(l.price, i18n.language)}
                            {l.size && <em> · {t('products.size')} {l.size}</em>}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <dl className="ocard__totals">
                    {(o.discount > 0 || o.pointsDiscount > 0) && (<><dt>{t('order.subtotal')}</dt><dd>{formatPrice(o.subtotal, i18n.language)}</dd></>)}
                    {o.discount > 0 && (<><dt>{t(o.kind === 'box' ? 'boxes.boxDiscount' : 'business.bulkDiscount')}</dt><dd>− {formatPrice(o.discount, i18n.language)}</dd></>)}
                    {o.pointsDiscount > 0 && (<><dt>{t('orders.pointsUsed', { count: o.pointsUsed })}{o.pointsRefunded ? ` (${t('orders.refunded')})` : ''}</dt><dd>− {formatPrice(o.pointsDiscount, i18n.language)}</dd></>)}
                    <dt className="is-total">{t('order.total')}</dt><dd className="is-total">{formatPrice(o.total, i18n.language)}</dd>
                    {o.pointsEarned > 0 && (<><dt>{t('orders.pointsGiven')}</dt><dd>★ {o.pointsEarned}</dd></>)}
                  </dl>
                </div>

                <dl className="ocard__customer">
                  {o.customer?.company && (<><dt>{t('auth.companyName')}</dt><dd>{o.customer.company}</dd></>)}
                  <dt>{t('order.fullName')}</dt>
                  <dd>{o.fullName}</dd>
                  {o.customer && (<><dt>{t('auth.email')}</dt><dd dir="ltr">{o.customer.email}</dd></>)}
                  <dt>{t('order.phone')}</dt>
                  <dd dir="ltr"><a href={`tel:${o.phone}`}>{o.phone}</a></dd>
                  <dt>{t('order.address')}</dt>
                  <dd className="ocard__address">{o.address}</dd>
                </dl>
              </div>

              <DeliveryAssign order={o} onSaved={(updated) => setOrders((list) => list.map((x) => (x.id === updated.id ? updated : x)))} />

              <div className="ocard__actions">
                {o.productStatus === 'sold' ? (
                  <div className="ocard__sold">
                    <span className="ocard__sold-tag">✓ {t('orders.soldInShop')}</span>
                    <button type="button" className="ocard__link" disabled={saving === o.id} onClick={() => markSold(o, false)}>
                      {t('orders.putBack')}
                    </button>
                  </div>
                ) : o.productStatus === 'deleted' ? (
                  <span className="ocard__muted">{t('orders.productDeleted')}</span>
                ) : (
                  <button type="button" className="btn btn--dark ocard__sold-btn" disabled={saving === o.id} onClick={() => markSold(o, true)}>
                    {t('orders.markSold')}
                  </button>
                )}
                <label>
                  <span>{t('orders.changeStatus')}</span>
                  <select value={o.status} disabled={saving === o.id} onChange={(e) => changeStatus(o, e.target.value)}>
                    {ORDER_STATUSES.map((s) => <option key={s} value={s}>{t(`orders.statuses.${s}`)}</option>)}
                  </select>
                </label>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
