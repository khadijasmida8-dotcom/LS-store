import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '../i18n';
import { useAuth } from '../context/AuthContext';
import { useBulk } from '../context/BulkContext';
import { api } from '../lib/api';
import { showAlert } from '../lib/alerts';
import { CATALOG } from '../lib/catalog';
import './Navbar.css';

const SHOP_SECTIONS = ['men', 'women'];

function LanguageSwitcher({ className = '' }) {
  const { i18n, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = LANGUAGES.find((l) => l.code === i18n.language) || LANGUAGES[0];

  useEffect(() => {
    const onDoc = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  return (
    <div className={`lang ${className}`} ref={ref}>
      <button
        className="nav-link lang__toggle"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('nav.language')}
        onClick={() => setOpen((o) => !o)}
      >
        {current.label}
        <svg width="8" height="5" viewBox="0 0 8 5" aria-hidden="true"><path d="M1 1l3 3 3-3" fill="none" stroke="currentColor" /></svg>
      </button>
      {open && (
        <ul className="lang__menu" role="listbox">
          {LANGUAGES.map((l) => (
            <li key={l.code}>
              <button
                role="option"
                aria-selected={l.code === current.code}
                className={l.code === current.code ? 'is-active' : ''}
                onClick={() => { i18n.changeLanguage(l.code); setOpen(false); }}
              >
                <span>{l.label}</span>
                <span className="lang__name">{l.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MegaMenu({ section, onClose }) {
  const { t } = useTranslation();
  return (
    <div className="mega" onMouseLeave={onClose}>
      <div className="mega__inner">
        <div className="mega__col">
          <p className="mega__heading">{t(`nav.${section}`)}</p>
          <Link to={`/${section}`} onClick={onClose} className="mega__link mega__link--strong">{t('nav.newIn')}</Link>
          <Link to={`/${section}`} onClick={onClose} className="mega__link mega__link--strong">{t('nav.shopAll')}</Link>
        </div>
        <div className="mega__groups">
          {Object.entries(CATALOG[section]).map(([group, types]) => (
            <div key={group} className="mega__col">
              <p className="mega__heading">{t(`products.groups.${group}`)}</p>
              <ul className="mega__list">
                {types.map((ty) => (
                  <li key={ty}>
                    <Link to={`/${section}?type=${ty}`} onClick={onClose} className="mega__link">{t(`products.types.${ty}`)}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Unread messages for the logged-in user. Checks often while a livreur is on the way,
// and shows new messages as browser notifications when the customer allowed them.
function useUnreadCount(user) {
  const { t } = useTranslation();
  const [unread, setUnread] = useState(0);
  const [active, setActive] = useState(false);
  const seen = useRef(null);

  useEffect(() => {
    if (!user) { setUnread(0); setActive(false); seen.current = null; return undefined; }
    const refresh = () => api('/me/notifications').then((d) => {
      setUnread(d.unread);
      setActive(d.activeDelivery);
      const fresh = d.notifications.filter((n) => !n.read && seen.current && new Date(n.createdAt) > seen.current);
      fresh.forEach((n) => showAlert(t(`messages.${n.kind}.title`), t(`messages.${n.kind}.alert`, n.data), n.id));
      // Server times only, so a wrong clock on the phone does not hide or repeat alerts
      const newest = d.notifications[0] ? new Date(d.notifications[0].createdAt) : new Date(0);
      if (!seen.current || newest > seen.current) seen.current = newest;
    }).catch(() => {});
    const onRead = () => setUnread(0);
    refresh();
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, active ? 15000 : 120000);
    window.addEventListener('notifications:read', onRead);
    return () => { clearInterval(timer); window.removeEventListener('notifications:read', onRead); };
  }, [user?.id, active, t]); // eslint-disable-line react-hooks/exhaustive-deps
  return unread;
}

export default function Navbar() {
  const { t } = useTranslation();
  const { user, openAuth } = useAuth();
  const bulk = useBulk();
  const unread = useUnreadCount(user);
  const isAdmin = user?.role === 'admin';
  // Account-specific link: fidelity card for customers, bulk order space for businesses
  const extraLink = user?.role === 'customer' ? { to: '/fidelity', label: t('nav.fidelity') }
    : user?.role === 'business' ? { to: '/business', label: t('nav.business'), badge: bulk.items.length }
    : null;
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState(null);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setMega(null); setDrawer(false); }, [pathname]);
  useEffect(() => { document.body.style.overflow = drawer ? 'hidden' : ''; }, [drawer]);

  const transparent = pathname === '/' && !scrolled && !mega && !drawer;

  const accountButton = user ? (
    <Link to="/account" className="nav-link">{t('auth.welcome', { name: user.firstName })}</Link>
  ) : (
    <button className="nav-link" onClick={() => openAuth()}>{t('nav.login')}</button>
  );

  return (
    <header className={`site-header ${transparent ? 'is-transparent' : 'is-solid'}`}>
      <div className="announcement">{t('announcement')}</div>

      <nav className="navbar" aria-label="Main">
        <div className="navbar__start">
          <button className="nav-link navbar__burger" aria-label={t('nav.menu')} onClick={() => setDrawer(true)}>
            <span /><span />
          </button>
          <ul className="navbar__links">
            {SHOP_SECTIONS.map((s) => (
              <li key={s} onMouseEnter={() => setMega(s)}>
                <NavLink to={`/${s}`} className={`nav-link ${mega === s ? 'is-hover' : ''}`}>{t(`nav.${s}`)}</NavLink>
              </li>
            ))}
            <li onMouseEnter={() => setMega(null)}>
              <NavLink to="/boxes" className="nav-link">{t('nav.boxes')}</NavLink>
            </li>
            <li onMouseEnter={() => setMega(null)}>
              <NavLink to="/about" className="nav-link">{t('nav.about')}</NavLink>
            </li>
            {isAdmin && (
              <li onMouseEnter={() => setMega(null)}>
                <NavLink to="/dashboard" className="nav-link nav-link--admin">{t('nav.dashboard')}</NavLink>
              </li>
            )}
          </ul>
        </div>

        <Link to="/" className="navbar__logo" aria-label="LS Store home" onMouseEnter={() => setMega(null)}>
          LS<span>STORE</span>
        </Link>

        <div className="navbar__end" onMouseEnter={() => setMega(null)}>
          <LanguageSwitcher className="hide-mobile" />
          {extraLink && (
            <NavLink to={extraLink.to} className="nav-link hide-mobile nav-link--badged">
              {extraLink.label}
              {extraLink.badge > 0 && <span className="nav-badge" aria-label={`(${extraLink.badge})`}>{extraLink.badge}</span>}
            </NavLink>
          )}
          {user && (
            <NavLink to="/my-orders" className="nav-link hide-mobile nav-link--badged">
              {t('nav.myOrders')}
              {unread > 0 && <span className="nav-badge" aria-label={t('messages.unread', { count: unread })}>{unread}</span>}
            </NavLink>
          )}
          <span className="hide-mobile">{accountButton}</span>
          {user ? (
            <Link to="/account" className="nav-link navbar__account-icon" aria-label={t('nav.account')}><UserIcon /></Link>
          ) : (
            <button className="nav-link navbar__account-icon" aria-label={t('nav.login')} onClick={() => openAuth()}>
              <UserIcon />
            </button>
          )}
        </div>
      </nav>

      {mega && <MegaMenu section={mega} onClose={() => setMega(null)} />}

      <div className={`drawer ${drawer ? 'is-open' : ''}`} aria-hidden={!drawer}>
        <div className="drawer__backdrop" onClick={() => setDrawer(false)} />
        <aside className="drawer__panel">
          <div className="drawer__top">
            <button className="nav-link" onClick={() => setDrawer(false)}>{t('nav.close')}</button>
          </div>
          <ul className="drawer__links">
            {[...SHOP_SECTIONS, 'boxes', 'about', ...(isAdmin ? ['dashboard'] : [])].map((s) => (
              <li key={s}><NavLink to={`/${s}`}>{t(`nav.${s}`)}</NavLink></li>
            ))}
            {extraLink && (
              <li>
                <NavLink to={extraLink.to}>
                  {extraLink.label}
                  {extraLink.badge > 0 && <span className="nav-badge">{extraLink.badge}</span>}
                </NavLink>
              </li>
            )}
            {user && (
              <li>
                <NavLink to="/my-orders">
                  {t('nav.myOrders')}
                  {unread > 0 && <span className="nav-badge">{unread}</span>}
                </NavLink>
              </li>
            )}
          </ul>
          <div className="drawer__bottom">
            {accountButton}
            <LanguageSwitcher className="lang--inline" />
          </div>
        </aside>
      </div>
    </header>
  );
}

function UserIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </svg>
  );
}
