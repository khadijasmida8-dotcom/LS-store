import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatPrice } from '../lib/format';
import { LOYALTY, maxRedeemable, pointsValue, roundMoney } from '../lib/rules';
import './OrderModal.css';

const PHONE = /^(\+|00)?\d{8,15}$/;

/**
 * Checkout for one piece, an outfit box or a bulk order.
 * - pieces: the pieces in the order (for the summary)
 * - request: what identifies the order for the API ({ productId } | { boxId } | { productIds })
 * - discount / discountLabel: box saving or bulk discount, already worked out by the page
 */
export default function OrderModal({ title, pieces, request, discount = 0, discountLabel, onClose, onUnavailable, onOrdered }) {
  const { t, i18n } = useTranslation();
  const { user, refreshUser } = useAuth();
  const lang = i18n.language;
  const [form, setForm] = useState({ fullName: `${user.firstName} ${user.lastName}`, address: '', phone: '' });
  const [usePoints, setUsePoints] = useState(0);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const firstInput = useRef(null);

  const subtotal = roundMoney(pieces.reduce((sum, p) => sum + p.price, 0));
  const toPay = roundMoney(subtotal - discount);
  const maxPoints = user.role === 'customer' ? maxRedeemable(user.points, toPay) : 0;
  const pointOptions = Array.from({ length: maxPoints / LOYALTY.redeemStep + 1 }, (_, i) => i * LOYALTY.redeemStep);
  const total = roundMoney(toPay - pointsValue(usePoints));

  useEffect(() => {
    firstInput.current?.focus();
    const onKey = (e) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [busy, onClose]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const validate = () => {
    const er = {};
    if (form.fullName.trim().length < 2) er.fullName = t('order.errors.fullName');
    if (form.address.trim().length < 5) er.address = t('order.errors.address');
    if (!PHONE.test(form.phone.replace(/[\s.\-()]/g, ''))) er.phone = t('order.errors.phone');
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    setServerError('');
    try {
      const { order } = await api('/orders', { body: { ...request, ...form, usePoints } });
      setDone(order);
      onOrdered?.(order);
      if (usePoints) refreshUser(); // the card balance changed
    } catch (err) {
      if (['fullName', 'address', 'phone'].includes(err.code)) setErrors({ [err.code]: t(`order.errors.${err.code}`) });
      else if (['sold', 'unavailable'].includes(err.code)) { setServerError(t(`order.errors.${err.code}`)); onUnavailable?.(err.data); }
      else if (err.code === 'points') setServerError(t('order.errors.points'));
      else setServerError(err.status === 429 ? t('order.errors.tooMany') : t('order.errors.generic'));
    }
    setBusy(false);
  };

  return (
    <div className="omodal" role="presentation">
      <div className="omodal__backdrop" onClick={() => !busy && onClose()} />
      <div className="omodal__box" role="dialog" aria-modal="true" aria-labelledby="omodal-title">
        <button className="omodal__close" onClick={onClose} disabled={busy} aria-label={t('nav.close')}>×</button>

        {done ? (
          <div className="omodal__done">
            <span className="omodal__check" aria-hidden="true">✓</span>
            <h2 id="omodal-title">{t('order.thanksTitle')}</h2>
            <p>{t('order.thanksText', { name: form.fullName.split(' ')[0] })}</p>
            {done.pointsToEarn > 0 && <p className="omodal__points">{t('order.pointsToEarn', { count: done.pointsToEarn })}</p>}
            <div className="omodal__done-actions">
              <Link to={`/my-orders/${done.id}/track`} className="btn btn--dark" onClick={onClose}>{t('tracking.open')}</Link>
              <button className="btn btn--outline" onClick={onClose}>{t('order.continue')}</button>
            </div>
          </div>
        ) : (
          <>
            <h2 id="omodal-title" className="omodal__title">{title}</h2>
            <ul className="omodal__items">
              {pieces.map((p) => (
                <li key={p.id} className="omodal__item">
                  {p.image && <img src={p.image} alt="" />}
                  <div>
                    <span className="omodal__brand">{p.brand}</span>
                    <span className="omodal__name">{p.name}</span>
                    <span className="omodal__price">
                      {formatPrice(p.price, lang)}
                      {p.size && <em> · {t('products.size')} {p.size}</em>}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <form onSubmit={submit} noValidate className="omodal__form">
              <label className="field">
                <span>{t('order.fullName')}</span>
                <input ref={firstInput} value={form.fullName} onChange={set('fullName')} autoComplete="name" maxLength={80}
                  aria-invalid={!!errors.fullName} />
                {errors.fullName && <small className="omodal__err">{errors.fullName}</small>}
              </label>
              <label className="field">
                <span>{t('order.address')}</span>
                <textarea rows={2} value={form.address} onChange={set('address')} autoComplete="street-address" maxLength={300}
                  placeholder={t('order.addressPlaceholder')} aria-invalid={!!errors.address} />
                {errors.address && <small className="omodal__err">{errors.address}</small>}
              </label>
              <label className="field">
                <span>{t('order.phone')}</span>
                <input type="tel" dir="ltr" value={form.phone} onChange={set('phone')} autoComplete="tel" inputMode="tel" maxLength={20}
                  placeholder="20 123 456" aria-invalid={!!errors.phone} />
                {errors.phone && <small className="omodal__err">{errors.phone}</small>}
              </label>

              {maxPoints > 0 && (
                <label className="field omodal__use-points">
                  <span>{t('order.usePoints', { points: user.points })}</span>
                  <select value={usePoints} onChange={(e) => setUsePoints(Number(e.target.value))}>
                    {pointOptions.map((n) => (
                      <option key={n} value={n}>
                        {n === 0 ? t('order.noPoints') : t('order.pointsOption', { points: n, value: formatPrice(pointsValue(n), lang) })}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <dl className="omodal__summary">
                {(discount > 0 || usePoints > 0) && (<><dt>{t('order.subtotal')}</dt><dd>{formatPrice(subtotal, lang)}</dd></>)}
                {discount > 0 && (<><dt>{discountLabel}</dt><dd>− {formatPrice(discount, lang)}</dd></>)}
                {usePoints > 0 && (<><dt>{t('order.pointsDiscount')}</dt><dd>− {formatPrice(pointsValue(usePoints), lang)}</dd></>)}
                <dt className="omodal__total">{t('order.total')}</dt><dd className="omodal__total">{formatPrice(total, lang)}</dd>
              </dl>

              {serverError && <p className="auth__error" role="alert">{serverError}</p>}

              <button className="btn btn--dark omodal__submit" disabled={busy}>
                {busy ? t('auth.loading') : t('order.submit')}
              </button>
              <p className="omodal__note">{t('order.note')}</p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
