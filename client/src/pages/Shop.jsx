import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { typesFor } from '../lib/catalog';
import { useTranslation } from 'react-i18next';
import { formatPrice } from '../lib/format';
import { api } from '../lib/api';
import { useBulk } from '../context/BulkContext';
import './Shop.css';

export default function Shop({ section }) {
  const { t, i18n } = useTranslation();
  const [products, setProducts] = useState(null);
  const [failed, setFailed] = useState(false);
  const bulk = useBulk();
  const [params, setParams] = useSearchParams();
  const type = params.get('type') || 'all';
  const setType = (ty) => setParams(ty === 'all' ? {} : { type: ty }, { replace: true });

  useEffect(() => {
    const ctrl = new AbortController();
    setProducts(null);
    setFailed(false);
    api(`/products?category=${section}`, { signal: ctrl.signal })
      .then((d) => setProducts(d.products))
      .catch((err) => { if (err.name !== 'AbortError') { setFailed(true); setProducts([]); } });
    return () => ctrl.abort();
  }, [section]);

  const types = useMemo(
    () => typesFor(section).filter((ty) => (products || []).some((p) => p.type === ty) || ty === type),
    [products, section, type]
  );
  const shown = (products || []).filter((p) => type === 'all' || p.type === type);

  return (
    <section className="shop">
      <header className="shop__head">
        <h1 className="shop__title">
          {t(`pages.${section}`)}
          {type !== 'all' && <span className="shop__subtitle">{t(`products.types.${type}`)}</span>}
        </h1>
        {products && <p className="shop__count">{t('shop.count', { count: shown.length })}</p>}
      </header>

      {(types.length > 1 || type !== 'all') && (
        <div className="shop__filters">
          {['all', ...types].map((ty) => (
            <button key={ty} className={type === ty ? 'is-active' : ''} onClick={() => setType(ty)}>
              {ty === 'all' ? t('shop.all') : t(`products.types.${ty}`)}
            </button>
          ))}
        </div>
      )}

      {products === null ? (
        <div className="shop__grid">{Array.from({ length: 8 }, (_, i) => <div key={i} className="pcard pcard--skeleton" />)}</div>
      ) : failed ? (
        <p className="shop__empty" role="alert">{t('order.errors.generic')}</p>
      ) : shown.length === 0 ? (
        <p className="shop__empty">{t('shop.empty')}</p>
      ) : (
        <div className="shop__grid">
          {shown.map((p) => (
            <Link key={p.id} to={`/product/${p.id}`} className={`pcard ${p.status === 'sold' ? 'is-sold' : ''}`}>
              <div className="pcard__media">
                <img src={p.images[0]} alt={p.name} loading="lazy" />
                {p.images[1] && <img className="pcard__alt" src={p.images[1]} alt="" loading="lazy" />}
                {p.status === 'sold' && <span className="pcard__badge">{t('products.statuses.sold')}</span>}
                {bulk.has(p.id) && <span className="pcard__badge pcard__badge--bulk">{t('business.inBulk')}</span>}
              </div>
              <div className="pcard__info">
                <span className="pcard__brand">{p.brand}</span>
                <span className="pcard__name">{p.name}</span>
                <span className="pcard__meta">
                  <span className="pcard__price">{formatPrice(p.price, i18n.language)}</span>
                  {p.originalPrice > p.price && <s className="pcard__was">{formatPrice(p.originalPrice, i18n.language)}</s>}
                  {p.size && <span className="pcard__size">{p.size}</span>}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
