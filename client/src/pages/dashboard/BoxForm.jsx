import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminGet, adminSend } from './api';
import { formatPrice } from '../../lib/format';
import { CLOTHING_SIZES, SHOE_SIZES, roundMoney } from '../../lib/rules';

const STATUSES = ['available', 'hidden'];

// Build an outfit box from pieces already in the shop
export default function BoxForm({ box, onClose, onSaved }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const isEdit = Boolean(box);
  const [form, setForm] = useState(() => ({
    name: box?.name || '',
    category: box?.category || 'women',
    clothingSize: box?.clothingSize || '',
    shoeSize: box?.shoeSize || '',
    price: box?.price ?? '',
    status: box?.status || 'available',
    description: box?.description || '',
  }));
  const [selected, setSelected] = useState(() => box?.products.map((p) => p.id) || []);
  const [pieces, setPieces] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Pieces that can go in the box: on sale and not already in another box
  useEffect(() => {
    setPieces(null);
    adminGet(`/products?category=${form.category}`)
      .then(({ products }) => setPieces(products.filter((p) => p.status === 'available' || box?.products.some((bp) => bp.id === p.id))))
      .catch((err) => setError(err.message));
  }, [form.category, box?.id]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [busy, onClose]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setCategory = (category) => { setForm((f) => ({ ...f, category })); setSelected([]); };
  const toggle = (id) => setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  const value = roundMoney((pieces || []).filter((p) => selected.includes(p.id)).reduce((sum, p) => sum + p.price, 0));
  const price = Number(form.price);
  const priceOk = price > 0 && price < value;

  const submit = async (e) => {
    e.preventDefault();
    if (selected.length < 2 || selected.length > 8) return setError(t('boxes.admin.errors.pieces'));
    if (!form.clothingSize || !form.shoeSize) return setError(t('boxes.admin.errors.sizes'));
    if (!priceOk) return setError(t('boxes.admin.errors.price', { value: formatPrice(value, lang) }));
    setBusy(true);
    setError('');
    try {
      const body = { ...form, price, products: selected };
      const { box: saved } = await adminSend(isEdit ? 'PUT' : 'POST', isEdit ? `/boxes/${box.id}` : '/boxes', body);
      onSaved(saved);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="pform is-open">
      <div className="pform__backdrop" onClick={() => !busy && onClose()} />
      <aside className="pform__panel" role="dialog" aria-modal="true" aria-label={t(isEdit ? 'boxes.admin.editTitle' : 'boxes.admin.addTitle')}>
        <div className="pform__top">
          <h2>{t(isEdit ? 'boxes.admin.editTitle' : 'boxes.admin.addTitle')}</h2>
          <button className="nav-link" onClick={onClose} disabled={busy}>{t('nav.close')}</button>
        </div>

        <form onSubmit={submit} className="pform__form">
          <div className="pform__seg" role="radiogroup" aria-label={t('products.category')}>
            {['women', 'men'].map((c) => (
              <button key={c} type="button" role="radio" aria-checked={form.category === c}
                className={form.category === c ? 'is-active' : ''} onClick={() => setCategory(c)}>
                {t(`nav.${c}`)}
              </button>
            ))}
          </div>

          <label className="field">
            <span>{t('products.name')}</span>
            <input value={form.name} onChange={set('name')} required maxLength={120} placeholder={t('boxes.admin.namePlaceholder')} />
          </label>
          <div className="pform__row">
            <label className="field">
              <span>{t('boxes.clothingSize')}</span>
              <select value={form.clothingSize} onChange={set('clothingSize')} required>
                <option value="" disabled>{t('boxes.choose')}</option>
                {CLOTHING_SIZES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="field">
              <span>{t('boxes.shoeSize')}</span>
              <select value={form.shoeSize} onChange={set('shoeSize')} required>
                <option value="" disabled>{t('boxes.choose')}</option>
                {SHOE_SIZES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
          </div>

          <div className="pform__group">
            <span className="pform__label">{t('boxes.admin.pickPieces')} <em>{selected.length}/8</em></span>
            {pieces === null ? (
              <p className="pform__hint">{t('auth.loading')}</p>
            ) : pieces.length === 0 ? (
              <p className="pform__hint">{t('boxes.admin.noPieces')}</p>
            ) : (
              <div className="dash__pick">
                {pieces.map((p) => (
                  <label key={p.id}>
                    <input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} />
                    <img src={p.images[0]} alt="" loading="lazy" />
                    <span><strong>{formatPrice(p.price, lang)}</strong> · {p.size || '—'}</span>
                    <span>{p.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="pform__row">
            <label className="field">
              <span>{t('boxes.admin.price')}</span>
              <input type="number" min="0" step="0.001" inputMode="decimal" value={form.price} onChange={set('price')} required />
            </label>
            <label className="field">
              <span>{t('products.status')}</span>
              <select value={form.status} onChange={set('status')}>
                {(box?.status === 'sold' ? ['sold'] : STATUSES).map((s) => <option key={s} value={s}>{t(`products.statuses.${s}`)}</option>)}
              </select>
            </label>
          </div>
          <p className="dash__boxsum">
            <span>{t('boxes.separately')}: <strong>{formatPrice(value, lang)}</strong></span>
            {form.price !== '' && (
              <span className={priceOk ? '' : 'is-bad'}>
                {priceOk ? t('boxes.admin.customerSaves', { amount: formatPrice(roundMoney(value - price), lang) }) : t('boxes.admin.errors.price', { value: formatPrice(value, lang) })}
              </span>
            )}
          </p>

          <label className="field">
            <span>{t('products.description')}</span>
            <textarea rows={3} value={form.description} onChange={set('description')} maxLength={2000} placeholder={t('boxes.admin.descriptionPlaceholder')} />
          </label>

          {error && <p className="auth__error" role="alert">{error}</p>}

          <div className="pform__actions">
            <button type="button" className="btn btn--outline" onClick={onClose} disabled={busy}>{t('products.cancel')}</button>
            <button className="btn btn--dark" disabled={busy}>{busy ? t('auth.loading') : t(isEdit ? 'products.save' : 'boxes.admin.create')}</button>
          </div>
        </form>
      </aside>
    </div>
  );
}
