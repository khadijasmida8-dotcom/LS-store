// Order status changes and delivery tracking, shared by the admin, the customer and the livreur routes
import crypto from 'node:crypto';
import Notification from '../models/Notification.js';
import { refundSpentPoints, respendPoints } from './loyalty.js';
import { DELIVERY, distanceKm, etaMinutes } from '../../shared/rules.mjs';

const notify = (order, kind, data = {}) =>
  order.user && Notification.create({ user: order.user, kind, data: { order: order._id, ...data } });

export const newDeliveryToken = () => crypto.randomBytes(16).toString('hex');

// Changes the status, keeps the timeline, gives back fidelity points on cancel and tells the customer
export async function changeStatus(order, status) {
  const previous = order.status;
  if (status === previous) return;
  if (status === 'cancelled') await refundSpentPoints(order);
  if (previous === 'cancelled') await respendPoints(order);
  order.status = status;
  if (!order.statusHistory?.length) order.statusHistory = [{ status: 'new', at: order.createdAt }];
  order.statusHistory.push({ status, at: new Date() });
  if (status === 'shipped') await notify(order, 'out_for_delivery', { driverName: order.delivery?.driverName });
  if (status === 'delivered') await notify(order, 'delivered');
}

// Sends the "your livreur is arriving" alert once per order
export async function announceArrival(order) {
  if (order.delivery?.arrivingAt) return;
  order.delivery.arrivingAt = new Date();
  const left = remaining(order);
  await notify(order, 'arriving', { driverName: order.delivery.driverName, minutes: left?.minutes });
}

// Distance and time left, when both the livreur and the destination are known
export function remaining(order) {
  const { position, destination } = order.delivery || {};
  if (!position?.lat || !destination?.lat) return null;
  const km = distanceKm(position, destination);
  return { km: Math.round(km * 100) / 100, minutes: etaMinutes(km) };
}

export const isNear = (order) => {
  const left = remaining(order);
  return Boolean(left && left.km <= DELIVERY.arrivingRadiusKm);
};

// What the customer's tracking page needs (never the livreur's secret link)
export function trackingView(order) {
  const json = order.toJSON();
  const d = order.delivery || {};
  return {
    id: json.id,
    status: json.status,
    kind: json.kind,
    boxName: json.boxName,
    items: json.items,
    total: json.total,
    address: json.address,
    createdAt: json.createdAt,
    statusHistory: json.statusHistory,
    delivery: {
      driverName: d.driverName,
      driverPhone: d.driverPhone,
      windowFrom: d.windowFrom,
      windowTo: d.windowTo,
      destination: d.destination?.lat ? d.destination : null,
      start: d.start?.lat ? d.start : null,
      position: d.position?.lat ? d.position : null,
      trail: d.trail || [],
      arriving: Boolean(d.arrivingAt),
      remaining: remaining(order),
    },
  };
}
