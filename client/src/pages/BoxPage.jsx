import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { formatPrice, pieceOf } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import Carton from '../components/Carton';
import PieceDetail from '../components/PieceDetail';
import OrderModal from '../components/OrderModal';
import './Features.css';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function BoxPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { user, openAuth } = useAuth();
  const [box, setBox] = useState(undefined);
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState(null); // index of the piece shown in detail
  const [ordering, setOrdering] = useState(false);
  const [wantsToOrder, setWantsToOrder] = useState(false);
  const cartonRef = useRef(null);
  const cardRefs = useRef([]);

  useEffect(() => {
    const ctrl = new AbortController();
    setBox(undefined);
    setOpen(false);
    api(`/boxes/${id}`, { signal: ctrl.signal })
      .then((d) => setBox(d.box))
      .catch((err) => { if (err.name !== 'AbortError') setBox(null); });
    return () => ctrl.abort();
  }, [id]);

  useEffect(() => {
    if (user && wantsToOrder) { setWantsToOrder(false); setOrdering(true); }
  }, [user, wantsToOrder]);

  // Unboxing: every piece flies out of the carton to its place, one after the other
  useLayoutEffect(() => {
    if (!open || reducedMotion() || !cartonRef.current) return;
    const from = cartonRef.current.getBoundingClientRect();
    const fromX = from.left + from.width / 2;
    const fromY = from.top + from.height * 0.4;
    cardRefs.current.forEach((card, i) => {
      if (!card) return;
      const to = card.getBoundingClientRect();
      const dx = fromX - (to.left + to.width / 2);
      const dy = fromY - (to.top + to.height / 2);
      card.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(.25) rotate(${(i % 2 ? 1 : -1) * 10}deg)`, opacity: 0 },
          { opacity: 1, offset: 0.35 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 750, delay: 450 + i * 120, easing: 'cubic-bezier(.2, .9, .25, 1.1)', fill: 'backwards' }
      );
    });
  }, [open]);

  if (box === undefined) return <section className="product product--loading" />;
  if (box === null)
    return (
      <section className="page">
        <h1 className="page__title">{t('boxes.notFound')}</h1>
        <Link to="/boxes" className="btn btn--dark">{t('boxes.backToBoxes')}</Link>
      </section>
    );

  const sold = box.status !== 'available';
  const order = () => {
    if (user) return setOrdering(true);
    setWantsToOrder(true);
    openAuth('order');
  };

  return (
    <article className="boxpage">
      <div className={`unbox ${open ? 'is-open' : ''}`}>
        <div className="unbox__stage" ref={cartonRef}>
          <Carton box={box} open={open} onClick={() => setOpen((o) => !o)} />
        </div>
        <p className="unbox__hint" aria-live="polite">
          {open ? t('unbox.openedHint', { count: box.products.length }) : t('unbox.hint')}
        </p>
        {open && (
          <>
            <ul className="unbox__pieces">
              {box.products.map((p, i) => (
                <li key={p.id} ref={(el) => { cardRefs.current[i] = el; }}>
                  <button type="button" className="unbox__piece" onClick={() => setViewing(i)}>
                    <img src={p.images[0]} alt={p.name} />
                    <span className="pcard__brand">{p.brand} · {t(`products.types.${p.type}`)}</span>
                    <span className="pcard__name">{p.name}</span>
                    <span className="pcard__meta">
                      <span>{formatPrice(p.price, lang)}</span>
                      {p.size && <span className="pcard__size">{p.size}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="ocard__link unbox__reset" onClick={() => setOpen(false)}>{t('unbox.closeBox')}</button>
          </>
        )}
      </div>

      <div className="product__info">
        <Link to={`/boxes?category=${box.category}&size=${box.clothingSize}&shoeSize=${box.shoeSize}`} className="product__crumb">
          {t('boxes.title')} / {t(`nav.${box.category}`)}
        </Link>
        <h1 className="product__name">{box.name}</h1>
        <dl className="product__specs">
          <dt>{t('boxes.clothingSize')}</dt><dd>{box.clothingSize}</dd>
          <dt>{t('boxes.shoeSize')}</dt><dd>{box.shoeSize}</dd>
          <dt>{t('boxes.contains')}</dt><dd>{t('boxes.pieces', { count: box.products.length })}</dd>
        </dl>
        <dl className="boxpage__value">
          <dt>{t('boxes.separately')}</dt><dd><s>{formatPrice(box.value, lang)}</s></dd>
          <dt>{t('boxes.boxPrice')}</dt><dd className="boxpage__price">{formatPrice(box.price, lang)}</dd>
          <dt>{t('boxes.youSave')}</dt>
          <dd><span className="product__save">−{formatPrice(box.saving, lang)} ({Math.round((box.saving / box.value) * 100)}%)</span></dd>
        </dl>
        <button className="btn btn--dark product__cta" disabled={sold} onClick={order}>
          {sold ? t('products.statuses.sold') : t('boxes.orderBox')}
        </button>
        {!open && (
          <button type="button" className="btn btn--outline product__cta" onClick={() => setOpen(true)}>{t('unbox.seeInside')}</button>
        )}
        {!user && !sold && <p className="product__note">{t('order.loginNote')}</p>}
        {box.description && <p className="product__desc">{box.description}</p>}
      </div>

      {viewing !== null && (
        <PieceDetail pieces={box.products} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />
      )}

      {ordering && (
        <OrderModal
          title={t('boxes.orderTitle', { name: box.name })}
          pieces={box.products.map(pieceOf)}
          request={{ boxId: box.id }}
          discount={box.saving}
          discountLabel={t('boxes.boxDiscount')}
          onClose={() => setOrdering(false)}
          onUnavailable={() => setBox((b) => ({ ...b, status: 'sold' }))}
        />
      )}
    </article>
  );
}
