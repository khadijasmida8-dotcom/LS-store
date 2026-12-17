import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { formatPrice } from '../lib/format';
import { CLOTHING_SIZES, SHOE_SIZES } from '../lib/rules';
import Carton from '../components/Carton';
import './Features.css';

// Outfit boxes: the customer gives their sizes and sees the full outfits that fit them
export default function Boxes() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const search = { category: params.get('category') || 'women', size: params.get('size') || '', shoeSize: params.get('shoeSize') || '' };
  const [form, setForm] = useState(search);
  const [boxes, setBoxes] = useState(null);
  const [failed, setFailed] = useState(false);
  const searched = Boolean(search.size && search.shoeSize);
  const query = params.toString();

  useEffect(() => {
    const ctrl = new AbortController();
    setBoxes(null);
    setFailed(false);
    api(`/boxes?${query}`, { signal: ctrl.signal })
      .then((d) => setBoxes(d.boxes))
      .catch((err) => { if (err.name !== 'AbortError') setFailed(true); });
    return () => ctrl.abort();
  }, [query]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    setParams(form);
  };

  return (
    <section className="boxes">
      <header className="boxes__head">
        <p className="boxes__eyebrow">{t('boxes.eyebrow')}</p>
        <h1 className="boxes__title">{t('boxes.title')}</h1>
        <p className="boxes__lead">{t('boxes.lead')}</p>
      </header>

      <form className="boxes__finder" onSubmit={submit}>
        <div className="boxes__seg" role="radiogroup" aria-label={t('products.category')}>
          {['women', 'men'].map((c) => (
            <button key={c} type="button" role="radio" aria-checked={form.category === c}
              className={form.category === c ? 'is-active' : ''} onClick={() => setForm((f) => ({ ...f, category: c }))}>
              {t(`nav.${c}`)}
            </button>
          ))}
        </div>
        <label className="field">
          <span>{t('boxes.clothingSize')}</span>
          <select value={form.size} onChange={set('size')} required>
            <option value="" disabled>{t('boxes.choose')}</option>
            {CLOTHING_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label className="field">
          <span>{t('boxes.shoeSize')}</span>
          <select value={form.shoeSize} onChange={set('shoeSize')} required>
            <option value="" disabled>{t('boxes.choose')}</option>
            {SHOE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <button className="btn btn--dark">{t('boxes.find')}</button>
      </form>

      <h2 className="boxes__results-title">
        {searched
          ? t('boxes.resultsFor', { section: t(`nav.${search.category}`), size: search.size, shoeSize: search.shoeSize })
          : t('boxes.latest')}
      </h2>

      {failed ? (
        <p className="shop__empty" role="alert">{t('order.errors.generic')}</p>
      ) : boxes === null ? (
        <div className="boxes__grid">{[0, 1, 2].map((i) => <div key={i} className="bcard bcard--skeleton" />)}</div>
      ) : boxes.length === 0 ? (
        <p className="shop__empty">{searched ? t('boxes.noneForSize') : t('boxes.none')}</p>
      ) : (
        <div className="boxes__grid">{boxes.map((b) => <BoxCard key={b.id} box={b} />)}</div>
      )}
    </section>
  );
}

function BoxCard({ box }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  return (
    <Link to={`/boxes/${box.id}`} className="bcard">
      <div className="bcard__carton">
        <Carton box={box} size="sm" />
        <span className="bcard__save">−{formatPrice(box.saving, lang)}</span>
      </div>
      <div className="bcard__info">
        <span className="bcard__meta">{t('boxes.pieces', { count: box.products.length })} · {box.clothingSize} · {t('boxes.shoes')} {box.shoeSize}</span>
        <span className="bcard__name">{box.name}</span>
        <span className="pcard__meta">
          <span className="pcard__price">{formatPrice(box.price, lang)}</span>
          <s className="pcard__was">{formatPrice(box.value, lang)}</s>
        </span>
      </div>
    </Link>
  );
}
