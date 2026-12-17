import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { formatPrice, pieceOf } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useBulk } from '../context/BulkContext';
import OrderModal from '../components/OrderModal';
import './Shop.css';

export default function ProductPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const { user, openAuth } = useAuth();
  const bulk = useBulk();
  const [product, setProduct] = useState(undefined);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const [ordering, setOrdering] = useState(false);
  const [wantsToOrder, setWantsToOrder] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    setProduct(undefined);
    setFailed(false);
    setActive(0);
    api(`/products/${id}`, { signal: ctrl.signal })
      .then((d) => setProduct(d.product))
      .catch((err) => {
        if (err.name === 'AbortError') return;
        if (err.status === 404) setProduct(null);
        else setFailed(true);
      });
    return () => ctrl.abort();
  }, [id]);

  // Logged in from the "Order" button: open the order form straight away
  useEffect(() => {
    if (user && wantsToOrder) { setWantsToOrder(false); setOrdering(true); }
  }, [user, wantsToOrder]);

  const order = () => {
    if (user) return setOrdering(true);
    setWantsToOrder(true);
    openAuth('order');
  };

  if (failed)
    return (
      <section className="page">
        <h1 className="page__title">{t('order.errors.generic')}</h1>
        <button className="btn btn--dark" onClick={() => window.location.reload()}>{t('shop.retry')}</button>
      </section>
    );
  if (product === undefined) return <section className="product product--loading" />;
  if (product === null)
    return (
      <section className="page">
        <h1 className="page__title">{t('shop.notFound')}</h1>
        <Link to="/" className="btn btn--dark">{t('shop.backHome')}</Link>
      </section>
    );

  const sold = product.status === 'sold';
   const boxes = product.boxes || []; // boxes that also contain this piece (it can still be bought alone)
  const isApprovedBusiness = user?.role === 'business' && user.businessStatus === 'approved';
  const inBulk = bulk.has(product.id);
  const saving = product.originalPrice > product.price ? Math.round((1 - product.price / product.originalPrice) * 100) : 0;

  return (
    <article className="product">
      <div className="product__gallery">
        <div className="product__main">
          <img src={product.images[active]} alt={product.name} />
        </div>
        {product.images.length > 1 && (
          <div className="product__thumbs">
            {product.images.map((src, i) => (
              <button key={src} className={i === active ? 'is-active' : ''} onClick={() => setActive(i)} aria-label={`${i + 1}`}>
                <img src={src} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="product__info">
        <Link to={`/${product.category}`} className="product__crumb">{t(`nav.${product.category}`)} / {t(`products.types.${product.type}`)}</Link>
        <p className="product__brand">{product.brand}</p>
        <h1 className="product__name">{product.name}</h1>
        <div className="product__prices">
          <span className="product__price">{formatPrice(product.price, i18n.language)}</span>
          {saving > 0 && (
            <>
              <s>{formatPrice(product.originalPrice, i18n.language)}</s>
              <span className="product__save">−{saving}%</span>
            </>
          )}
        </div>

        <dl className="product__specs">
          {product.size && (<><dt>{t('products.size')}</dt><dd>{product.size}</dd></>)}
          <dt>{t('products.condition')}</dt><dd>{t(`products.conditions.${product.condition}`)}</dd>
        </dl>

                <button className="btn btn--dark product__cta" disabled={sold} onClick={order}>
          {sold ? t('products.statuses.sold') : t('order.cta')}
        </button>
        {isApprovedBusiness && !sold && (
          <button className="btn btn--outline product__cta" onClick={() => (inBulk ? bulk.remove(product.id) : bulk.add(product))}>
            {inBulk ? t('business.removeFromBulk') : t('business.addToBulk')}
          </button>
        )}
        {!user && !sold && <p className="product__note">{t('order.loginNote')}</p>}
        {!sold && boxes.map((b) => (
          <div key={b.id} className="product__boxnote">
            <p>{t('boxes.pieceAlsoInBox', { name: b.name })}</p>
            <Link to={`/boxes/${b.id}`} className="btn btn--outline product__cta">{t('boxes.seeBox')}</Link>
          </div>
        ))}
        <p className="product__note">{t('shop.uniqueNote')}</p>

        {product.description && <p className="product__desc">{product.description}</p>}
      </div>

      {ordering && (
        <OrderModal
          title={t('order.title')}
          pieces={[pieceOf(product)]}
          request={{ productId: product.id }}
          onClose={() => setOrdering(false)}
          onUnavailable={() => setProduct((p) => ({ ...p, status: 'sold' }))}
        />
      )}
    </article>
  );
}
