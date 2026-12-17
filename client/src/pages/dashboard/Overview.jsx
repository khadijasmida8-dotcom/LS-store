import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { adminGet, adminSend } from './api';
import { localeOf } from '../../lib/api';

export default function Overview() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [businesses, setBusinesses] = useState([]);
  const [saving, setSaving] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([adminGet('/stats'), adminGet('/users'), adminGet('/businesses')])
      .then(([s, u, b]) => { setStats(s); setUsers(u.users); setBusinesses(b.businesses); })
      .catch((err) => setError(err.message));
  }, []);

  // Approve or refuse a business account; the company gets a message on the site
  const decide = async (business, status) => {
    setSaving(business.id);
    setError('');
    try {
      const { business: updated } = await adminSend('PATCH', `/businesses/${business.id}`, { status });
      setBusinesses((list) => list.map((b) => (b.id === updated.id ? updated : b)));
      if (business.businessStatus === 'pending') setStats((s) => ({ ...s, pendingBusinesses: s.pendingBusinesses - 1 }));
    } catch (err) {
      setError(err.message);
    }
    setSaving(null);
  };

  const cards = [
    { key: 'customers', value: stats?.customers },
    { key: 'newThisWeek', value: stats?.newThisWeek },
    { key: 'products', value: stats?.products },
    { key: 'orders', value: stats?.orders },
    { key: 'newOrders', value: stats?.newOrders },
    { key: 'boxes', value: stats?.boxes },
    { key: 'pendingBusinesses', value: stats?.pendingBusinesses },
  ];
  const fmt = new Intl.DateTimeFormat(localeOf(i18n.language), { dateStyle: 'medium' });

  return (
    <>
      <header className="dash__head">
        <p className="dash__eyebrow">{t('dashboard.eyebrow')}</p>
        <h1 className="dash__title">{t('dashboard.nav.overview')}</h1>
        <p className="dash__sub">{t('auth.welcome', { name: user.firstName })}</p>
      </header>

      {error && <p className="dash__error" role="alert">{error}</p>}

      <div className="dash__cards">
        {cards.map((c) => (
          <div key={c.key} className="dash__card">
            <span className="dash__label">{t(`dashboard.${c.key}`)}</span>
            <span className="dash__value">{c.value ?? '–'}</span>
          </div>
        ))}
      </div>

      {businesses.length > 0 && (
        <div className="dash__panel">
          <h2>{t('dashboard.businessAccounts')}</h2>
          <div className="dash__table-wrap">
            <table className="dash__table">
              <thead>
                <tr>
                  <th>{t('auth.companyName')}</th>
                  <th>{t('auth.taxId')}</th>
                  <th>{t('dashboard.contact')}</th>
                  <th>{t('products.status')}</th>
                  <th aria-label={t('products.actions')} />
                </tr>
              </thead>
              <tbody>
                {businesses.map((b) => (
                  <tr key={b.id}>
                    <td><strong className="dash__pname">{b.company?.name}</strong><span className="dash__pbrand">{fmt.format(new Date(b.createdAt))}</span></td>
                    <td dir="ltr">{b.company?.taxId}</td>
                    <td>{b.firstName} {b.lastName}<span className="dash__pbrand" dir="ltr">{b.email} · {b.company?.phone}</span></td>
                    <td><span className={`dash__role dash__bstatus--${b.businessStatus}`}>{t(`business.status.${b.businessStatus}.title`)}</span></td>
                    <td className="dash__actions">
                      {b.businessStatus !== 'approved' && (
                        <button disabled={saving === b.id} onClick={() => decide(b, 'approved')}>{t('dashboard.approve')}</button>
                      )}
                      {b.businessStatus !== 'rejected' && (
                        <button className="is-danger" disabled={saving === b.id} onClick={() => decide(b, 'rejected')}>{t('dashboard.reject')}</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="dash__panel">
        <h2>{t('dashboard.recentUsers')}</h2>
        {users.length === 0 ? (
          <p className="dash__empty">{stats ? t('dashboard.noUsers') : t('auth.loading')}</p>
        ) : (
          <div className="dash__table-wrap">
            <table className="dash__table">
              <thead>
                <tr>
                  <th>{t('dashboard.name')}</th>
                  <th>{t('auth.email')}</th>
                  <th>{t('dashboard.role')}</th>
                  <th>{t('dashboard.joined')}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>{u.firstName} {u.lastName}</td>
                    <td dir="ltr">{u.email}</td>
                    <td><span className={`dash__role dash__role--${u.role}`}>{t(`dashboard.roles.${u.role}`)}</span></td>
                    <td>{fmt.format(new Date(u.createdAt))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
