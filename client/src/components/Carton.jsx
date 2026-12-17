import { useTranslation } from 'react-i18next';
import './Carton.css';

/**
 * An outfit box drawn as a closed carton. When `open`, the lid lifts off and the first pieces peek out.
 * Rendered as a button when `onClick` is given (box page), as a plain picture otherwise (box list).
 */
export default function Carton({ box, open = false, size = 'lg', onClick }) {
  const { t } = useTranslation();
  const Tag = onClick ? 'button' : 'div';
  const props = onClick
    ? { type: 'button', onClick, 'aria-expanded': open, 'aria-label': t(open ? 'unbox.close' : 'unbox.open', { name: box.name }) }
    : { 'aria-hidden': true };

  return (
    <Tag className={`carton carton--${size} ${open ? 'is-open' : ''}`} {...props}>
      <span className="carton__shadow" />
      <span className="carton__peek">
        {box.products.slice(0, 3).map((p, i) => (
          <img key={p.id} src={p.images[0]} alt="" style={{ '--i': i }} loading="lazy" />
        ))}
      </span>
      <span className="carton__body">
        <span className="carton__inside" />
        <span className="carton__label">
          <span className="carton__brand">LS<b>STORE</b></span>
          <span className="carton__name">{box.name}</span>
          <span className="carton__meta">
            {box.clothingSize} · {t('boxes.shoes')} {box.shoeSize} · {t('boxes.pieces', { count: box.products.length })}
          </span>
        </span>
        <span className="carton__tape carton__tape--front" />
      </span>
      <span className="carton__lid">
        <span className="carton__tape" />
      </span>
    </Tag>
  );
}
