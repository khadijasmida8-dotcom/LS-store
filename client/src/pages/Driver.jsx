import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { formatPrice } from '../lib/format';
import './Tracking.css';

const DeliveryMap = lazy(() => import('../components/DeliveryMap'));
const SEND_EVERY = 5000; // position sent at most every 5 s

// Livreur page, opened from the secret link the shop sends. Shares the phone's GPS position with the customer.
export default function Driver() {
  const { token } = useParams();
  const { t, i18n } = useTranslation();
  const [delivery, setDelivery] = useState(null);
  const [error, setError] = useState('');
  const [sharing, setSharing] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [busy, setBusy] = useState(false);
  const lastSent = useRef(0);
  const watchId = useRef(null);
  const wakeLock = useRef(null);
  const base = `/delivery/${token}`;

  useEffect(() => {
    api(base).then((d) => setDelivery(d.delivery)).catch(() => setError('unknown'));
  }, [base]);

  const stopSharing = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    wakeLock.current?.release?.().catch(() => {});
    wakeLock.current = null;
    setSharing(false);
  }, []);

  useEffect(() => stopSharing, [stopSharing]);

  const startSharing = async () => {
    if (!navigator.geolocation) return setGpsError(t('driver.noGps'));
    setGpsError('');
    // Keep the screen on while delivering, so the position keeps being sent
    try { wakeLock.current = await navigator.wakeLock?.request('screen'); } catch { /* not supported */ }
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        if (Date.now() - lastSent.current < SEND_EVERY) return;
        lastSent.current = Date.now();
        api(`${base}/position`, { body: { lat: p.coords.latitude, lng: p.coords.longitude } })
          .then((d) => setDelivery(d.delivery))
          .catch((err) => { if (err.code === 'finished') stopSharing(); });
      },
      (err) => { setGpsError(t(err.code === 1 ? 'driver.gpsDenied' : 'driver.noGps')); stopSharing(); },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
    setSharing(true);
  };

  const action = async (name, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    try {
      const d = await api(`${base}/${name}`, { method: 'POST' });
      setDelivery(d.delivery);
      if (name === 'start') await startSharing();
      if (name === 'delivered') stopSharing();
    } catch (err) {
      setGpsError(err.message);
    }
    setBusy(false);
  };

  if (error) return <section className="page"><h1 className="page__title">{t('driver.unknown')}</h1></section>;
  if (!delivery) return <section className="track"><p className="myorders__muted">{t('auth.loading')}</p></section>;

  const finished = ['delivered', 'cancelled'].includes(delivery.status);
  const onTheWay = delivery.status === 'shipped';
  const dest = delivery.destination;

  return (
    <section className="track driver">
      <p className="boxes__eyebrow">{t('driver.eyebrow', { name: delivery.driverName })}</p>
      <h1 className="driver__title">{delivery.fullName}</h1>

      <div className="track__card">
        <p className="track__address">{delivery.address}</p>
        <div className="driver__actions">
          <a className="btn btn--outline" href={`tel:${delivery.phone}`}>{t('driver.callCustomer')} · <span dir="ltr">{delivery.phone}</span></a>
          {dest && (
            <a className="btn btn--outline" href={`https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}`} target="_blank" rel="noreferrer">
              {t('driver.navigate')}
            </a>
          )}
        </div>
        <p className="driver__collect">{t('driver.collect', { amount: formatPrice(delivery.total, i18n.language), count: delivery.pieces })}</p>
        {!dest && <p className="fidelity__muted">{t('driver.noPin')}</p>}
      </div>

      {finished ? (
        <div className="track__card"><p className="track__big">✓ {t(`driver.finished.${delivery.status}`)}</p></div>
      ) : (
        <div className="driver__controls">
          {!onTheWay ? (
            <button className="btn btn--dark" disabled={busy} onClick={() => action('start')}>{t('driver.start')}</button>
          ) : sharing ? (
            <p className="driver__live" role="status"><span className="track__arriving-dot" aria-hidden="true" /> {t('driver.sharing')}</p>
          ) : (
            <button className="btn btn--dark" onClick={startSharing}>{t('driver.share')}</button>
          )}
          {onTheWay && delivery.remaining && (
            <p className="fidelity__muted">{t('tracking.minutes', { count: delivery.remaining.minutes })} · {t('tracking.distance', { km: delivery.remaining.km })}</p>
          )}
          {onTheWay && (
            <div className="driver__actions">
              <button className="btn btn--outline" disabled={busy || delivery.arriving} onClick={() => action('arriving')}>
                {delivery.arriving ? `✓ ${t('driver.customerAlerted')}` : t('driver.arriving')}
              </button>
              <button className="btn btn--dark" disabled={busy} onClick={() => action('delivered', t('driver.confirmDelivered'))}>{t('driver.delivered')}</button>
            </div>
          )}
          {gpsError && <p className="auth__error" role="alert">{gpsError}</p>}
        </div>
      )}

      <Suspense fallback={<div className="dmap" />}>
        <DeliveryMap destination={dest} position={delivery.position} labels={{ destination: delivery.fullName, driver: t('driver.you') }} />
      </Suspense>
    </section>
  );
}
