import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminGet } from './api';
import { formatPrice } from '../../lib/format';

export default function Sales() {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    adminGet('/orders/sales')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  const lang = i18n.language;
  const locale = lang === 'ar' ? 'ar-TN' : lang === 'fr' ? 'fr-TN' : 'en-GB';
  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const monthName = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date());
  const totals = data?.totals;

  const cards = [
    { key: 'revenue', label: t('sales.totalRevenue'), value: totals && formatPrice(totals.revenue, lang), big: true },
    { key: 'count', label: t('sales.totalSales'), value: totals?.count },
    { key: 'monthRevenue', label: t('sales.monthRevenue', { month: monthName }), value: totals && formatPrice(totals.monthRevenue, lang) },
    { key: 'monthCount', label: t('sales.monthSales', { month: monthName }), value: totals?.monthCount },
  ];

  return (
    <>
      <header className="dash__head">
        <p className="dash__eyebrow">{t('dashboard.eyebrow')}</p>
        <h1 className="dash__title">{t('dashboard.nav.sales')}</h1>
        <p className="dash__sub">{t('sales.subtitle')}</p>
      </header>

      {error && <p className="dash__error" role="alert">{error}</p>}

      <div className="dash__cards">
        {cards.map((c) => (
          <div key={c.key} className={`dash__card ${c.big ? 'dash__card--accent' : ''}`}>
            <span className="dash__label">{c.label}</span>
            <span className="dash__value">{c.value ?? '–'}</span>
          </div>
        ))}
      </div>

      <div className="dash__panel">
        <h2>{t('sales.history')}</h2>
        {!data ? (
          <p className="dash__empty">{t('auth.loading')}</p>
        ) : data.sales.length === 0 ? (
          <div className="dash__empty-box">
            <p className="dash__empty-title">{t('sales.empty')}</p>
            <p className="dash__empty">{t('sales.emptyHint')}</p>
          </div>
        ) : (
          <div className="dash__table-wrap">
            <table className="dash__table dash__table--products">
              <thead>
                <tr>
                  <th>{t('sales.date')}</th>
                  <th>{t('products.photo')}</th>
                  <th>{t('products.name')}</th>
                  <th>{t('sales.customer')}</th>
                  <th className="dash__num">{t('products.price')}</th>
                </tr>
              </thead>
              <tbody>
                {data.sales.map((s) => (
                  <tr key={s.id}>
                    <td>{fmt.format(new Date(s.soldAt))}</td>
                    <td>{s.items[0]?.image && <img className="dash__thumb" src={s.items[0].image} alt="" loading="lazy" />}</td>
                    <td>
                      <strong className="dash__pname">{s.kind === 'box' ? s.boxName : s.items[0]?.name}</strong>
                      <span className="dash__pbrand">
                        {s.items.length > 1
                          ? `${t(`myOrders.kinds.${s.kind}`)} · ${t('boxes.pieces', { count: s.items.length })}`
                          : `${s.items[0]?.brand} · ${t(`products.types.${s.items[0]?.type}`, { defaultValue: s.items[0]?.type })}`}
                      </span>
                    </td>
                    <td>{s.fullName}<span className="dash__pbrand" dir="ltr">{s.phone}</span></td>
                    <td className="dash__price dash__num">+ {formatPrice(s.soldPrice, lang)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4}>{t('sales.total')}</td>
                  <td className="dash__price dash__num">{formatPrice(totals.revenue, lang)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
