import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminSend } from './api';

// "2026-12-17T09:00" for <input type="datetime-local">, in the admin's local time
const toInput = (date) => {
  if (!date) return '';
  const d = new Date(date);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
// wa.me needs the international number without "+": Tunisian 8-digit numbers get 216
const waNumber = (phone) => {
  const digits = phone.replace(/\D/g, '').replace(/^00/, '');
  return digits.length === 8 ? `216${digits}` : digits;
};

// Livreur and delivery window for one order, and the secret tracking link to send to the livreur
export default function DeliveryAssign({ order, onSaved }) {
  const { t } = useTranslation();
  const d = order.delivery || {};
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    driverName: d.driverName || '',
    driverPhone: d.driverPhone || '',
    windowFrom: toInput(d.windowFrom),
    windowTo: toInput(d.windowTo),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const link = d.token ? `${window.location.origin}/delivery/${d.token}` : '';
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = {
        ...form,
        windowFrom: form.windowFrom ? new Date(form.windowFrom).toISOString() : '',
        windowTo: form.windowTo ? new Date(form.windowTo).toISOString() : '',
      };
      const { order: updated } = await adminSend('PATCH', `/orders/${order.id}/delivery`, body);
      onSaved(updated);
      setOpen(false);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  };

  if (order.status === 'cancelled') return null;

  return (
    <div className="dassign">
      {d.driverName && !open ? (
        <div className="dassign__summary">
          <span>🛵 {d.driverName} · <span dir="ltr">{d.driverPhone}</span></span>
          {order.status !== 'delivered' && (
            <div className="dassign__link">
              <button type="button" className="ocard__link" onClick={copy}>{copied ? t('delivery.copied') : t('delivery.copyLink')}</button>
              <a className="ocard__link" target="_blank" rel="noreferrer"
                href={`https://wa.me/${waNumber(d.driverPhone)}?text=${encodeURIComponent(t('delivery.whatsapp', { name: order.fullName, link }))}`}>
                {t('delivery.sendWhatsapp')}
              </a>
              <button type="button" className="ocard__link" onClick={() => setOpen(true)}>{t('products.edit')}</button>
            </div>
          )}
        </div>
      ) : !open ? (
        order.status !== 'delivered' && <button type="button" className="ocard__link" onClick={() => setOpen(true)}>+ {t('delivery.assign')}</button>
      ) : (
        <form className="dassign__form" onSubmit={save}>
          <div className="pform__row">
            <label className="field"><span>{t('delivery.driverName')}</span><input value={form.driverName} onChange={set('driverName')} required maxLength={60} /></label>
            <label className="field"><span>{t('delivery.driverPhone')}</span><input type="tel" dir="ltr" value={form.driverPhone} onChange={set('driverPhone')} required maxLength={20} /></label>
          </div>
          <div className="pform__row">
            <label className="field"><span>{t('delivery.windowFrom')}</span><input type="datetime-local" value={form.windowFrom} onChange={set('windowFrom')} /></label>
            <label className="field"><span>{t('delivery.windowTo')}</span><input type="datetime-local" value={form.windowTo} onChange={set('windowTo')} /></label>
          </div>
          {error && <p className="auth__error" role="alert">{error}</p>}
          <div className="dassign__buttons">
            <button type="button" className="ocard__link" onClick={() => setOpen(false)} disabled={busy}>{t('products.cancel')}</button>
            <button className="btn btn--dark" disabled={busy}>{busy ? t('auth.loading') : t('delivery.save')}</button>
          </div>
        </form>
      )}
    </div>
  );
}
