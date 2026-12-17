import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatPrice } from '../lib/format';
import './OrderModal.css';

// Details of one piece taken out of an outfit box, with previous / next to look through the whole box
export default function PieceDetail({ pieces, index, onIndex, onClose }) {
  const { t, i18n } = useTranslation();
  const piece = pieces[index];
  const [photo, setPhoto] = useState(0);
  const go = (step) => onIndex((index + step + pieces.length) % pieces.length);

  useEffect(() => setPhoto(0), [index]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(document.dir === 'rtl' ? -1 : 1);
      if (e.key === 'ArrowLeft') go(document.dir === 'rtl' ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  });

  return (
    <div className="omodal" role="presentation">
      <div className="omodal__backdrop" onClick={onClose} />
      <div className="omodal__box piece" role="dialog" aria-modal="true" aria-labelledby="piece-title">
        <button className="omodal__close" onClick={onClose} aria-label={t('nav.close')}>×</button>
        <p className="piece__count">{t('unbox.pieceOf', { n: index + 1, total: pieces.length })}</p>
        <div className="piece__photo">
          <img src={piece.images[photo]} alt={piece.name} />
        </div>
        {piece.images.length > 1 && (
          <div className="product__thumbs">
            {piece.images.map((src, i) => (
              <button key={src} className={i === photo ? 'is-active' : ''} onClick={() => setPhoto(i)} aria-label={`${i + 1}`}>
                <img src={src} alt="" />
              </button>
            ))}
          </div>
        )}
        <p className="product__brand">{piece.brand} · {t(`products.types.${piece.type}`)}</p>
        <h2 id="piece-title" className="piece__name">{piece.name}</h2>
        <dl className="product__specs">
          <dt>{t('products.price')}</dt>
          <dd>{formatPrice(piece.price, i18n.language)}{piece.originalPrice > piece.price && <s className="piece__was">{formatPrice(piece.originalPrice, i18n.language)}</s>}</dd>
          {piece.size && (<><dt>{t('products.size')}</dt><dd>{piece.size}</dd></>)}
          {piece.condition && (<><dt>{t('products.condition')}</dt><dd>{t(`products.conditions.${piece.condition}`)}</dd></>)}
        </dl>
        {piece.description && <p className="product__desc">{piece.description}</p>}
        <div className="piece__nav">
          <button type="button" className="btn btn--outline" onClick={() => go(-1)} disabled={pieces.length < 2}>{t('unbox.prev')}</button>
          <Link to={`/product/${piece.id}`} className="ocard__link">{t('unbox.fullPage')}</Link>
          <button type="button" className="btn btn--outline" onClick={() => go(1)} disabled={pieces.length < 2}>{t('unbox.next')}</button>
        </div>
      </div>
    </div>
  );
}
