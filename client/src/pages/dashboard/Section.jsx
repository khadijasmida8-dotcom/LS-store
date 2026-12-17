import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminDelete, adminGet } from './api';
import { formatPrice } from '../../lib/format';
import ProductForm from './ProductForm';
import { typesFor } from '../../lib/catalog';
import Orders from './Orders';

function Products({ section }) {
  const { t, i18n } = useTranslation();
  const [products, setProducts] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null = closed, {} = new, product = edit
  const [filter, setFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const load = useCallback(() => {
    adminGet(`/products?category=${section}`)
      .then(({ products }) => setProducts(products))
      .catch((err) => setError(err.message));
  }, [section]);

  useEffect(() => { setProducts(null); load(); }, [load]);

  const remove = async (p) => {
    if (!window.confirm(t('products.confirmDelete', { name: p.name }))) return;
    try {
      await adminDelete(`/products/${p.id}`);
      setProducts((list) => list.filter((x) => x.id !== p.id));
    } catch (err) {
      setError(err.message);
    }
  };

  const onSaved = (saved) => {
    setProducts((list) => {
      if (saved.category !== section) return list.filter((p) => p.id !== saved.id);
      const exists = list.some((p) => p.id === saved.id);
      return exists ? list.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...list];
    });
    setEditing(null);
  };

  const usedTypes = typesFor(section).filter((ty) => (products || []).some((p) => p.type === ty));
  const shown = (products || []).filter(
    (p) => (filter === 'all' || p.status === filter) && (typeFilter === 'all' || p.type === typeFilter)
  );
  const counts = (products || []).reduce((acc, p) => ({ ...acc, [p.status]: (acc[p.status] || 0) + 1 }), {});

  return (
    <>
      <header className="dash__head dash__head--row">
        <div>
          <p className="dash__eyebrow">{t('dashboard.eyebrow')}</p>
          <h1 className="dash__title">{t(`dashboard.nav.${section}`)}</h1>
        </div>
        <button className="btn btn--dark" onClick={() => setEditing({})}>+ {t('dashboard.addProduct')}</button>
      </header>

      {error && <p className="dash__error" role="alert">{error}</p>}

      {products && products.length > 0 && (
        <div className="dash__filters" role="tablist">
          {['all', 'available', 'sold', 'hidden'].map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'is-active' : ''} onClick={() => setFilter(f)}>
              {t(`products.filter.${f}`)} <span>{f === 'all' ? products.length : counts[f] || 0}</span>
            </button>
          ))}
          {usedTypes.length > 1 && (
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label={t('products.type')}>
              <option value="all">{t('products.allTypes')}</option>
              {usedTypes.map((ty) => <option key={ty} value={ty}>{t(`products.types.${ty}`)}</option>)}
            </select>
          )}
        </div>
      )}

      {products === null ? (
        <p className="dash__empty">{t('auth.loading')}</p>
      ) : products.length === 0 ? (
        <div className="dash__empty-box">
          <p className="dash__empty-title">{t('dashboard.noProducts')}</p>
          <p className="dash__empty">{t('dashboard.productsHint')}</p>
          <button className="btn btn--dark" style={{ marginTop: 24 }} onClick={() => setEditing({})}>+ {t('dashboard.addProduct')}</button>
        </div>
      ) : (
        <div className="dash__table-wrap">
          <table className="dash__table dash__table--products">
            <thead>
              <tr>
                <th>{t('products.photo')}</th>
                <th>{t('products.name')}</th>
                <th>{t('products.size')}</th>
                <th>{t('products.condition')}</th>
                <th>{t('products.price')}</th>
                <th>{t('products.status')}</th>
                <th aria-label={t('products.actions')} />
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.id}>
                  <td><img className="dash__thumb" src={p.images[0]} alt="" loading="lazy" /></td>
                  <td>
                    <strong className="dash__pname">{p.name}</strong>
                    <span className="dash__pbrand">{p.brand} · {t(`products.types.${p.type}`)}</span>
                      {p.boxes?.length > 0 && <span className="dash__inbox">{t('boxes.inBoxTag', { name: p.boxes.map((b) => b.name).join(', ') })}</span>}
                  </td>
                  <td>{p.size || '—'}</td>
                  <td>{t(`products.conditions.${p.condition}`)}</td>
                  <td className="dash__price">{formatPrice(p.price, i18n.language)}</td>
                  <td><span className={`dash__status dash__status--${p.status}`}>{t(`products.statuses.${p.status}`)}</span></td>
                  <td className="dash__actions">
                    <button onClick={() => setEditing(p)}>{t('products.edit')}</button>
                    <button className="is-danger" onClick={() => remove(p)}>{t('products.delete')}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <ProductForm
          product={editing.id ? editing : null}
          category={section}
          onClose={() => setEditing(null)}
          onSaved={onSaved}
        />
      )}
    </>
  );
}

export default function Section({ section }) {
  return section === 'orders' ? <Orders /> : <Products key={section} section={section} />;
}
