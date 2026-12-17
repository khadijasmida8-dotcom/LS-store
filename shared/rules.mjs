// Business rules shared by the server (which enforces them) and the React app (which displays them).
// One file, so prices and points shown in the browser always match what the server charges.

export const CLOTHING_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
export const SHOE_SIZES = ['35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46'];

// Tunisian dinar has 3 decimals (millimes)
export const roundMoney = (n) => Math.round(n * 1000) / 1000;

// Bulk orders for approved business accounts: the more pieces, the bigger the discount
export const BULK = {
  minPieces: 3,
  maxPieces: 50,
  tiers: [
    { min: 10, rate: 0.15 },
    { min: 5, rate: 0.1 },
    { min: 3, rate: 0.05 },
  ],
};
export const bulkRate = (count) => BULK.tiers.find((t) => count >= t.min)?.rate || 0;

// Fidelity card: points are earned when an order is marked as sold, and spent as a discount
export const LOYALTY = {
  pointsPerDinar: 1,
  redeemStep: 100, // points are spent in blocks of 100…
  redeemValue: 10, // …each worth 10 DT
  tiers: [
    { key: 'classic', min: 0 },
    { key: 'silver', min: 300 },
    { key: 'gold', min: 1000 },
  ],
};

export const pointsEarnedFor = (amount) => Math.max(0, Math.floor((amount || 0) * LOYALTY.pointsPerDinar));
export const pointsValue = (points) => Math.floor(points / LOYALTY.redeemStep) * LOYALTY.redeemValue;

// Most points usable on an order: limited by the balance, and the discount must stay below the amount to pay
export function maxRedeemable(balance, amount) {
  const byBalance = Math.floor(Math.max(0, balance) / LOYALTY.redeemStep);
  const byAmount = Math.max(0, Math.ceil(amount / LOYALTY.redeemValue) - 1);
  return Math.min(byBalance, byAmount) * LOYALTY.redeemStep;
}

// Tier from lifetime points, plus the next tier to reach (null at the top)
export function tierFor(lifetimePoints = 0) {
  const tiers = LOYALTY.tiers;
  const index = tiers.reduce((found, t, i) => (lifetimePoints >= t.min ? i : found), 0);
  return { tier: tiers[index].key, next: tiers[index + 1] || null };
}

// Delivery: estimated window and live tracking
export const DELIVERY = {
  minWorkingDays: 1, // delivered between 1…
  maxWorkingDays: 3, // …and 3 working days after the order
  closedDays: [0], // no delivery on Sunday
  hours: [9, 18], // delivery hours
  averageSpeedKmh: 25, // city traffic, for the live arrival time
  arrivingRadiusKm: 0.7, // "your livreur is arriving" when this close
};

const addWorkingDays = (date, days) => {
  const d = new Date(date);
  let left = days;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    if (!DELIVERY.closedDays.includes(d.getDay())) left -= 1;
  }
  return d;
};

// Estimated delivery window for an order placed at `orderedAt` (in the customer's local time)
export function estimateWindow(orderedAt) {
  const from = addWorkingDays(orderedAt, DELIVERY.minWorkingDays);
  const to = addWorkingDays(orderedAt, DELIVERY.maxWorkingDays);
  from.setHours(DELIVERY.hours[0], 0, 0, 0);
  to.setHours(DELIVERY.hours[1], 0, 0, 0);
  return { from, to };
}

// Distance in km between two { lat, lng } points (as the crow flies)
export function distanceKm(a, b) {
  const rad = (deg) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export const etaMinutes = (km) => Math.max(1, Math.round((km / DELIVERY.averageSpeedKmh) * 60));

export const isLatLng = (p) =>
  p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
