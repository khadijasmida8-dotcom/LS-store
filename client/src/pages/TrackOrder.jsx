import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, localeOf } from '../lib/api';
import { formatPrice } from '../lib/format';
import { estimateWindow } from '../lib/rules';
import { STAGES } from '../lib/tracking';
import { alertsEnabled, alertsSupported, enableAlerts } from '../lib/alerts';
import './Tracking.css';

// The map library is only downloaded on tracking pages
const DeliveryMap = lazy(() => import('../components/DeliveryMap'));

const LIVE_EVERY = 8000; // while the livreur is on the way
const IDLE_EVERY = 60000;

// Refreshes the order every few seconds while the tab is visible
function useTracking(id) {
  const [tracking, setTracking] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(
    () => api(`/orders/${id}/tracking`).then((d) => { setTracking(d.tracking); setError(''); }).catch((err) => setError(err.status === 404 ? 'notFound' : 'generic')),
    [id]
  );
  const live = tracking?.status === 'shipped';

  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, live ? LIVE_EVERY : IDLE_EVERY);
    return () => clearInterval(timer);
  }, [load, live]);

  return { tracking, setTracking, error };
}

export default function TrackOrder() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { tracking, setTracking, error } = useTracking(id);
  const [alerts, setAlerts] = useState(alertsEnabled);
  const [pinState, setPinState] = useState('');

  const savePin = async (point) => {
    setPinState('saving');
    try {
      const d = await api(`/orders/${id}/destination`, { method: 'PUT', body: point });
      setTracking(d.tracking);
      setPinState('saved');
    } catch {
      setPinState('error');
    }
  };

  const locateMe = () => {
    if (!navigator.geolocation) return setPinState('noGps');
    setPinState('locating');
    navigator.geolocation.getCurrentPosition(
      (p) => savePin({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setPinState('noGps'),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  if (error === 'notFound')
    return (
      <section className="page">
        <h1 className="page__title">{t('tracking.notFound')}</h1>
        <Link to="/my-orders" className="btn btn--dark">{t('nav.myOrders')}</Link>
      </section>
    );
  if (!tracking) return <section className="track"><p className="myorders__muted">{error ? t('order.errors.generic') : t('auth.loading')}</p></section>;

  const { status, delivery } = tracking;
  const cancelled = status === 'cancelled';
  const finished = cancelled || status === 'delivered';
  const live = status === 'shipped';
  const reached = Object.fromEntries(tracking.statusHistory.map((h) => [h.status, h.at]));
  const current = STAGES.indexOf(status);
  const locale = localeOf(lang);
  const day = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  const hour = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });
  const when = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const slot = delivery.windowFrom
    ? { from: new Date(delivery.windowFrom), to: new Date(delivery.windowTo || delivery.windowFrom) }
    : estimateWindow(new Date(tracking.createdAt));
  const sameDay = slot.from.toDateString() === slot.to.toDateString();
  const first = tracking.items[0] || {};

  return (
    <section className="track">
      <Link to="/my-orders" className="product__crumb">← {t('nav.myOrders')}</Link>
      <header className="track__head">
        <h1 className="boxes__title">{t('tracking.title')}</h1>
        <div className="track__order">
          {first.image && <img src={first.image} alt="" />}
          <div>
            <strong>{tracking.kind === 'box' ? tracking.boxName : first.name}</strong>
            <span>
              {tracking.items.length > 1 && `${t('boxes.pieces', { count: tracking.items.length })} · `}
              {formatPrice(tracking.total, lang)}
            </span>
          </div>
        </div>
      </header>

      {live && delivery.arriving && (
        <div className="track__arriving" role="alert">
          <span className="track__arriving-dot" aria-hidden="true" />
          <div>
            <strong>{t('tracking.arrivingTitle')}</strong>
            <p>{t('tracking.arrivingText', { name: delivery.driverName || t('tracking.yourDriver') })}</p>
          </div>
          {delivery.driverPhone && <a className="btn btn--white" href={`tel:${delivery.driverPhone}`}>{t('tracking.call')}</a>}
        </div>
      )}

      <ol className={`track__steps ${cancelled ? 'is-cancelled' : ''}`} aria-label={t('myOrders.progress')}>
        {STAGES.map((stage, i) => {
          const state = cancelled ? 'todo' : i < current ? 'done' : i === current ? 'current' : 'todo';
          return (
            <li key={stage} className={`track__step is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              <span className="track__dot" aria-hidden="true">{state === 'done' ? '✓' : i + 1}</span>
              <span className="track__label">{t(`tracking.stages.${stage}`)}</span>
              {reached[stage] && <time>{when.format(new Date(reached[stage]))}</time>}
            </li>
          );
        })}
      </ol>
      {cancelled && <p className="auth__error">{t('tracking.cancelled')}</p>}

      <div className="track__grid">
        <div className="track__side">
          {!finished && (
            <div className="track__card">
              <span className="track__eyebrow">{live && delivery.remaining ? t('tracking.liveEta') : t('tracking.estimated')}</span>
              {live && delivery.remaining ? (
                <>
                  <p className="track__big">{t('tracking.minutes', { count: delivery.remaining.minutes })}</p>
                  <p className="fidelity__muted">{t('tracking.distance', { km: delivery.remaining.km.toLocaleString(locale) })}</p>
                </>
              ) : (
                <>
                  <p className="track__big">
                    {sameDay ? day.format(slot.from) : `${day.format(slot.from)} – ${day.format(slot.to)}`}
                  </p>
                  <p className="fidelity__muted">{t('tracking.hours', { from: hour.format(slot.from), to: hour.format(slot.to) })}</p>
                </>
              )}
            </div>
          )}
          {status === 'delivered' && (
            <div className="track__card">
              <span className="track__eyebrow">{t('tracking.stages.delivered')}</span>
              <p className="track__big">✓ {when.format(new Date(reached.delivered || Date.now()))}</p>
            </div>
          )}

          {delivery.driverName && !cancelled && (
            <div className="track__card track__driver">
              <span className="track__eyebrow">{t('tracking.driver')}</span>
              <p className="track__driver-name">{delivery.driverName}</p>
              {delivery.driverPhone && !finished && (
                <a className="btn btn--outline" href={`tel:${delivery.driverPhone}`}>{t('tracking.call')} · <span dir="ltr">{delivery.driverPhone}</span></a>
              )}
            </div>
          )}

          {!finished && alertsSupported() && (
            <div className="track__card">
              <span className="track__eyebrow">{t('tracking.alertsTitle')}</span>
              {alerts ? (
                <p className="fidelity__muted">✓ {t('tracking.alertsOn')}</p>
              ) : (
                <>
                  <p className="fidelity__muted">{t('tracking.alertsText')}</p>
                  <button type="button" className="btn btn--dark" onClick={async () => setAlerts(await enableAlerts())}>{t('tracking.alertsButton')}</button>
                </>
              )}
            </div>
          )}

          <div className="track__card">
            <span className="track__eyebrow">{t('myOrders.deliverTo')}</span>
            <p className="track__address">{tracking.address}</p>
            {!finished && (
              <>
                <p className="fidelity__muted">{delivery.destination ? t('tracking.pinSet') : t('tracking.pinHelp')}</p>
                <button type="button" className="btn btn--outline" onClick={locateMe} disabled={['saving', 'locating'].includes(pinState)}>
                  {pinState === 'locating' ? t('auth.loading') : t('tracking.useLocation')}
                </button>
                {pinState && !['saving', 'locating'].includes(pinState) && (
                  <p className={pinState === 'saved' ? 'fidelity__muted' : 'auth__error'} role="status">{t(`tracking.pin.${pinState}`)}</p>
                )}
              </>
            )}
          </div>
        </div>

        <div className="track__map">
          {live && !delivery.position && <p className="track__map-note">{t('tracking.waitingGps')}</p>}
          {!live && !finished && <p className="track__map-note">{t('tracking.mapLater')}</p>}
          <Suspense fallback={<div className="dmap" />}>
            <DeliveryMap
              destination={delivery.destination}
              position={live ? delivery.position : null}
              trail={live ? delivery.trail : []}
              onPick={finished ? undefined : savePin}
              labels={{ destination: t('tracking.you'), driver: delivery.driverName || t('tracking.yourDriver') }}
            />
          </Suspense>
          {live && delivery.position?.at && (
            <p className="fidelity__muted">{t('tracking.updated', { time: hour.format(new Date(delivery.position.at)) })}</p>
          )}
        </div>
      </div>
    </section>
  );
}
