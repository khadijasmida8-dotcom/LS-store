import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './DeliveryMap.css';

const TUNIS = [36.8065, 10.1815];
// Free OpenStreetMap tiles (no API key); toned down in DeliveryMap.css to match the shop
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

const icon = (className, html = '') => L.divIcon({ className: '', html: `<span class="map-pin ${className}">${html}</span>`, iconSize: [0, 0] });
const SCOOTER = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="17" r="2.5"/><circle cx="18" cy="17" r="2.5"/><path d="M8.5 17h7M15 6h2l2 8.5M17 11h-4l-2 3.5H8.5M6 14.5V11h4"/></svg>';
const HOME = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg>';

const toLatLng = (p) => (p ? [p.lat, p.lng] : null);

/**
 * Map of a delivery: destination (house), livreur (scooter), the road already done (trail)
 * and a dashed line for what is left. With `onPick`, a click on the map chooses the destination.
 */
export default function DeliveryMap({ destination, position, trail = [], onPick, labels = {} }) {
  const el = useRef(null);
  const map = useRef(null);
  const layers = useRef({});
  const fitted = useRef('');
  const pick = useRef(onPick);
  pick.current = onPick;

  useEffect(() => {
    const m = L.map(el.current, { zoomControl: true, scrollWheelZoom: false }).setView(TUNIS, 12);
    L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
    m.on('click', (e) => pick.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
    map.current = m;
    return () => m.remove();
  }, []);

  useEffect(() => {
    const m = map.current;
    const l = layers.current;
    const set = (key, latlng, make) => {
      if (!latlng) { l[key]?.remove(); delete l[key]; return; }
      if (l[key]) l[key].setLatLng ? l[key].setLatLng(latlng) : l[key].setLatLngs(latlng);
      else l[key] = make(latlng).addTo(m);
    };
    const dest = toLatLng(destination);
    const pos = toLatLng(position);
    const done = trail.map(toLatLng);

    set('trail', done.length > 1 ? done : null, (ll) => L.polyline(ll, { color: '#1a1917', weight: 4, opacity: 0.85 }));
    set('left', pos && dest ? [pos, dest] : null, (ll) => L.polyline(ll, { color: '#1a1917', weight: 2, dashArray: '6 8', opacity: 0.6 }));
    set('dest', dest, (ll) => L.marker(ll, { icon: icon('map-pin--home', HOME), keyboard: false }).bindTooltip(labels.destination || '', { direction: 'top', offset: [0, -18] }));
    set('driver', pos, (ll) => L.marker(ll, { icon: icon('map-pin--driver', SCOOTER), zIndexOffset: 1000, keyboard: false }).bindTooltip(labels.driver || '', { direction: 'top', offset: [0, -20] }));

    // Re-frame the map when a point appears, not on every move (so the customer can zoom freely)
    const shown = [dest, pos].filter(Boolean);
    const key = `${Boolean(dest)}-${Boolean(pos)}`;
    if (shown.length && key !== fitted.current) {
      fitted.current = key;
      if (shown.length === 1) m.setView(shown[0], 15);
      else m.fitBounds(L.latLngBounds([...shown, ...done]), { padding: [48, 48], maxZoom: 16 });
    } else if (pos && !m.getBounds().contains(pos)) {
      m.panTo(pos);
    }
  }, [destination, position, trail, labels.destination, labels.driver]);

  return <div ref={el} className={`dmap ${onPick ? 'dmap--pick' : ''}`} />;
}
