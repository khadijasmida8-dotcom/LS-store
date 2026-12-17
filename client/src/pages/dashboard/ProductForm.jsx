import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminSend } from './api';
import { CONDITIONS, STATUSES } from '../../lib/format';
import { CATALOG, typesFor } from '../../lib/catalog';
import { shrinkImage } from '../../lib/shrinkImage';

const MAX_PHOTOS = 8;
const MAX_SIZE = 15 * 1024 * 1024;
const MAX_UPLOAD = 4.5 * 1024 * 1024; // total per save, after shrinking (Netlify limit is ~6 MB)

export default function ProductForm({ product, category, onClose, onSaved }) {
  const { t } = useTranslation();
  const isEdit = Boolean(product);
  const [form, setForm] = useState(() => ({
    name: product?.name || '',
    brand: product?.brand || '',
    category: product?.category || category,
    type: product?.type || '',
    size: product?.size || '',
    condition: product?.condition || 'excellent',
    price: product?.price ?? '',
    originalPrice: product?.originalPrice ?? '',
    description: product?.description || '',
    status: product?.status || 'available',
  }));
  const [kept, setKept] = useState(product?.images || []);
  const [files, setFiles] = useState([]); // { file, url }
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileInput = useRef(null);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [busy, onClose]);

  // Release photo previews only when the form closes (not on every change)
  const filesRef = useRef(files);
  filesRef.current = files;
  useEffect(() => () => filesRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setCategory = (category) =>
    setForm((f) => ({ ...f, category, type: typesFor(category).includes(f.type) ? f.type : '' }));
  const setType = (type) => {
    setForm((f) => ({ ...f, type }));
    setError('');
  };
  const total = kept.length + files.length;

  const addFiles = (list) => {
    setError('');
    const incoming = Array.from(list || []);
    const tooBig = incoming.find((f) => f.size > MAX_SIZE);
    if (tooBig) return setError(t('products.errors.tooBig'));
    const room = MAX_PHOTOS - total;
    if (incoming.length > room) setError(t('products.errors.tooMany', { max: MAX_PHOTOS }));
    setFiles((prev) => [...prev, ...incoming.slice(0, room).map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.type) return setError(t('products.errors.noType'));
    if (total === 0) return setError(t('products.errors.noPhoto'));
    setBusy(true);
    setError('');
    const data = new FormData();
    Object.entries(form).forEach(([k, v]) => data.append(k, v));
    if (isEdit) data.append('keepImages', JSON.stringify(kept));
    const photos = await Promise.all(files.map(({ file }) => shrinkImage(file)));
    if (photos.reduce((sum, f) => sum + f.size, 0) > MAX_UPLOAD) {
      setError(t('products.errors.uploadTooBig'));
      setBusy(false);
      return;
    }
    photos.forEach((file) => data.append('images', file));
    try {
      const { product: saved } = await adminSend(isEdit ? 'PUT' : 'POST', isEdit ? `/products/${product.id}` : '/products', data);
      onSaved(saved);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="pform is-open">
      <div className="pform__backdrop" onClick={() => !busy && onClose()} />
      <aside className="pform__panel" role="dialog" aria-modal="true" aria-label={t(isEdit ? 'products.editTitle' : 'products.addTitle')}>
        <div className="pform__top">
          <h2>{t(isEdit ? 'products.editTitle' : 'products.addTitle')}</h2>
          <button className="nav-link" onClick={onClose} disabled={busy}>{t('nav.close')}</button>
        </div>

        <form onSubmit={submit} className="pform__form">
          <div className="pform__step">
            <div className="pform__step-head">
              <span className="pform__num">1</span>
              <span className="pform__step-title">{t('products.step1')}</span>
            </div>
            <div className="pform__seg" role="radiogroup" aria-label={t('products.category')}>
              {['men', 'women'].map((c) => (
                <button key={c} type="button" role="radio" aria-checked={form.category === c}
                  className={form.category === c ? 'is-active' : ''} onClick={() => setCategory(c)}>
                  {t(`nav.${c}`)}
                </button>
              ))}
            </div>
            <div className="pform__types" role="radiogroup" aria-label={t('products.type')}>
              {Object.entries(CATALOG[form.category]).map(([group, types]) => (
                <div key={group} className="pform__tgroup">
                  <span className="pform__tgroup-title">{t(`products.groups.${group}`)}</span>
                  <div className="pform__chips">
                    {types.map((ty) => (
                      <button key={ty} type="button" role="radio" aria-checked={form.type === ty}
                        className={`pform__chip ${form.type === ty ? 'is-active' : ''}`} onClick={() => setType(ty)}>
                        {t(`products.types.${ty}`)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pform__step-head">
            <span className="pform__num">2</span>
            <span className="pform__step-title">
              {form.type ? t('products.step2', { type: t(`products.types.${form.type}`) }) : t('products.pickTypeFirst')}
            </span>
          </div>

          <fieldset className="pform__rest" disabled={!form.type || busy}>
          <div className="pform__group">
            <span className="pform__label">{t('products.photos')} <em>{total}/{MAX_PHOTOS}</em></span>
            <div
              className="pform__photos"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}
            >
              {kept.map((src, i) => (
                <figure key={src} className="pform__photo">
                  <img src={src} alt="" />
                  {i === 0 && <span className="pform__cover">{t('products.cover')}</span>}
                  <button type="button" aria-label={t('products.removePhoto')} onClick={() => setKept((k) => k.filter((x) => x !== src))}>×</button>
                </figure>
              ))}
              {files.map((f, i) => (
                <figure key={f.url} className="pform__photo">
                  <img src={f.url} alt="" />
                  {kept.length === 0 && i === 0 && <span className="pform__cover">{t('products.cover')}</span>}
                  <button type="button" aria-label={t('products.removePhoto')} onClick={() => setFiles((fs) => fs.filter((x) => x !== f))}>×</button>
                </figure>
              ))}
              {total < MAX_PHOTOS && (
                <button type="button" className="pform__add" onClick={() => fileInput.current?.click()}>
                  <span>+</span>
                  {t('products.addPhotos')}
                </button>
              )}
            </div>
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden
              onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            <p className="pform__hint">{t('products.photosHint')}</p>
          </div>

          <Field label={t('products.name')} value={form.name} onChange={set('name')} required maxLength={120} placeholder={t('products.namePlaceholder')} />
          <div className="pform__row">
            <Field label={t('products.brand')} value={form.brand} onChange={set('brand')} required maxLength={60} placeholder="Levi's, Zara, Lacoste…" />
            <Field label={t('products.size')} value={form.size} onChange={set('size')} maxLength={20} placeholder="M, 42, 32/34…" />
          </div>
          <div className="pform__row">
            <Field label={t('products.priceLabel')} type="number" min="0" step="0.001" value={form.price} onChange={set('price')} required inputMode="decimal" />
            <Field label={t('products.originalPrice')} type="number" min="0" step="0.001" value={form.originalPrice} onChange={set('originalPrice')} inputMode="decimal" />
          </div>
          <div className="pform__row">
            <Select label={t('products.condition')} value={form.condition} onChange={set('condition')}
              options={CONDITIONS.map((c) => [c, t(`products.conditions.${c}`)])} />
            <Select label={t('products.status')} value={form.status} onChange={set('status')}
              options={STATUSES.map((c) => [c, t(`products.statuses.${c}`)])} />
          </div>
          <label className="field">
            <span>{t('products.description')}</span>
            <textarea rows={4} value={form.description} onChange={set('description')} maxLength={2000} placeholder={t('products.descriptionPlaceholder')} />
          </label>
          </fieldset>

          {error && <p className="auth__error" role="alert">{error}</p>}

          <div className="pform__actions">
            <button type="button" className="btn btn--outline" onClick={onClose} disabled={busy}>{t('products.cancel')}</button>
            <button className="btn btn--dark" disabled={busy}>{busy ? t('auth.loading') : t(isEdit ? 'products.save' : 'products.create')}</button>
          </div>
        </form>
      </aside>
    </div>
  );
}

function Field({ label, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...props} />
    </label>
  );
}

function Select({ label, options, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select {...props}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
}
