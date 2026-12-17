import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { adminGet } from './api';
import { useTranslation } from 'react-i18next';
import './Dashboard.css';

const ITEMS = [
  { to: '/dashboard', key: 'overview', end: true, icon: 'M4 13h6V4H4zm0 7h6v-5H4zm8 0h8v-9h-8zm0-16v5h8V4z' },
  { to: '/dashboard/men', key: 'men', icon: 'M12 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM7 21v-7l-2-1 2-3h10l2 3-2 1v7z' },
  { to: '/dashboard/women', key: 'women', icon: 'M12 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM8 10h8l3 9H5zm2 9v2m4-2v2' },
  { to: '/dashboard/boxes', key: 'boxes', icon: 'M3 8l9-5 9 5v8l-9 5-9-5zm0 0l9 5 9-5M12 13v8' },
  { to: '/dashboard/orders', key: 'orders', icon: 'M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0' },
  { to: '/dashboard/sales', key: 'sales', icon: 'M4 19h16M7 16V10m5 6V6m5 10v-4' },
];

export default function DashboardLayout() {
  const { t } = useTranslation();
  const [newOrders, setNewOrders] = useState(0);

  // Only admins get here (the route is protected in App.jsx)
  useEffect(() => {
    const refresh = () => adminGet('/stats').then((s) => setNewOrders(s.newOrders || 0)).catch(() => {});
    refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener('orders:changed', refresh);
    return () => { clearInterval(timer); window.removeEventListener('orders:changed', refresh); };
  }, []);

  return (
    <div className="dash-shell">
      <aside className="dash-side" aria-label={t('dashboard.title')}>
        <p className="dash-side__title">{t('dashboard.title')}</p>
        <nav>
          <ul>
            {ITEMS.map((item) => (
              <li key={item.key}>
                <NavLink to={item.to} end={item.end} className="dash-side__link">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true">
                    <path d={item.icon} />
                  </svg>
                  <span>{t(`dashboard.nav.${item.key}`)}</span>
                  {item.key === 'orders' && newOrders > 0 && (
                    <span className="dash-side__badge" aria-label={t('orders.newCount', { count: newOrders })}>{newOrders}</span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <section className="dash">
        <Outlet />
      </section>
    </div>
  );
}
