import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminDelete, adminGet } from './api';
import { formatPrice } from '../../lib/format';
import BoxForm from './BoxForm';

export default function BoxesAdmin() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [boxes, setBoxes] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null = closed, {} = new, box = edit

  useEffect(() => {
    adminGet('/boxes').then((d) => setBoxes(d.boxes)).catch((err) => setError(err.message));
  }, []);

  const remove = async (box) => {
    if (!window.confirm(t('boxes.admin.confirmDelete', { name: box.name }))) return;
    try {
      await adminDelete(`/boxes/${box.id}`);
      setBoxes((list) => list.filter((b) => b.id !== box.id));
    } catch (err) {
      setError(err.message);
    }
  };

  const onSaved = (saved) => {
    setBoxes((list) => (list.some((b) => b.id === saved.id) ? list.map((b) => (b.id === saved.id ? saved : b)) : [saved, ...list]));
    setEditing(null);
  };

  return (
    <>
      <header className="dash__head dash__head--row">
        <div>
          <p className="dash__eyebrow">{t('dashboard.eyebrow')}</p>
          <h1 className="dash__title">{t('dashboard.nav.boxes')}</h1>
          <p className="dash__sub">{t('boxes.admin.subtitle')}</p>
        </div>
        <button className="btn btn--dark" onClick={() => setEditing({})}>+ {t('boxes.admin.add')}</button>
      </header>

      {error && <p className="dash__error" role="alert">{error}</p>}

      {boxes === null ? (
        <p className="dash__empty">{t('auth.loading')}</p>
      ) : boxes.length === 0 ? (
        <div className="dash__empty-box">
          <p className="dash__empty-title">{t('boxes.admin.empty')}</p>
          <p className="dash__empty">{t('boxes.admin.emptyHint')}</p>
          <button className="btn btn--dark" style={{ marginTop: 24 }} onClick={() => setEditing({})}>+ {t('boxes.admin.add')}</button>
        </div>
      ) : (
        <div className="dash__table-wrap">
          <table className="dash__table dash__table--products">
            <thead>
              <tr>
                <th>{t('products.photos')}</th>
                <th>{t('products.name')}</th>
                <th>{t('boxes.sizes')}</th>
                <th className="dash__num">{t('boxes.separately')}</th>
                <th className="dash__num">{t('boxes.boxPrice')}</th>
                <th>{t('products.status')}</th>
                <th aria-label={t('products.actions')} />
              </tr>
            </thead>
            <tbody>
              {boxes.map((b) => (
                <tr key={b.id}>
                  <td><div className="dash__collage">{b.products.slice(0, 4).map((p) => <img key={p.id} src={p.images[0]} alt="" loading="lazy" />)}</div></td>
                  <td>
                    <strong className="dash__pname">{b.name}</strong>
                    <span className="dash__pbrand">{t(`nav.${b.category}`)} · {t('boxes.pieces', { count: b.products.length })}</span>
                  </td>
                  <td>{b.clothingSize} · {t('boxes.shoes')} {b.shoeSize}</td>
                  <td className="dash__num"><s>{formatPrice(b.value, lang)}</s></td>
                  <td className="dash__price dash__num">{formatPrice(b.price, lang)}</td>
                  <td><span className={`dash__status dash__status--${b.status}`}>{t(`products.statuses.${b.status}`)}</span></td>
                  <td className="dash__actions">
                    <button onClick={() => setEditing(b)}>{t('products.edit')}</button>
                    <button className="is-danger" onClick={() => remove(b)}>{t('products.delete')}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && <BoxForm box={editing.id ? editing : null} onClose={() => setEditing(null)} onSaved={onSaved} />}
    </>
  );
}
