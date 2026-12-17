import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, localeOf } from '../lib/api';
import { formatPrice } from '../lib/format';

const TRACKABLE = ['out_for_delivery', 'arriving', 'delivered'];

// The user's messages (thank-you notes, business approval…). Opening them marks them as read.
export default function Messages({ limit }) {
  const { t, i18n } = useTranslation();
  const [messages, setMessages] = useState(null);
  const [all, setAll] = useState(false);

  useEffect(() => {
    api('/me/notifications')
      .then(({ notifications, unread }) => {
        setMessages(notifications);
        if (unread) return api('/me/notifications/read', { method: 'POST' }).then(() => window.dispatchEvent(new Event('notifications:read')));
      })
      .catch(() => setMessages([]));
  }, []);

  if (!messages?.length) return null;
  // With a limit: the latest messages, and every unread one
  const shown = limit && !all ? messages.filter((m, i) => i < limit || !m.read) : messages;
  const fmt = new Intl.DateTimeFormat(localeOf(i18n.language), { dateStyle: 'medium' });

  return (
    <section className="messages" aria-label={t('messages.title')}>
      <h2 className="messages__title">{t('messages.title')}</h2>
      <ul>
        {shown.map((m) => (
          <li key={m.id} className={`message ${m.read ? '' : 'is-new'}`}>
            <div className="message__top">
              <strong>{t(`messages.${m.kind}.title`)}</strong>
              <time>{fmt.format(new Date(m.createdAt))}</time>
            </div>
            <p>{t(`messages.${m.kind}.text`, { ...m.data, total: formatPrice(m.data?.total, i18n.language) })}</p>
            {TRACKABLE.includes(m.kind) && m.data?.order && (
              <Link to={`/my-orders/${m.data.order}/track`} className="ocard__link">{t('tracking.open')}</Link>
            )}
          </li>
        ))}
      </ul>
      {shown.length < messages.length && (
        <button type="button" className="ocard__link" onClick={() => setAll(true)}>{t('messages.showAll', { count: messages.length })}</button>
      )}
    </section>
  );
}
