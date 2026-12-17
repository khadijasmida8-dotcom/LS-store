// Livreur page. No account needed: the secret link in the URL identifies the order.
import { Router } from 'express';
import Order from '../models/Order.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { announceArrival, changeStatus, isNear, remaining } from '../lib/delivery.js';
import { isLatLng } from '../../shared/rules.mjs';

const router = Router();
const TRAIL_MAX = 300;

// Finds the order of a valid link; finished orders close the link
router.param('token', async (req, res, next, token) => {
  try {
    if (!/^[a-f0-9]{32}$/.test(token)) return res.status(404).json({ message: 'Unknown delivery link' });
    const order = await Order.findOne({ 'delivery.token': token });
    if (!order) return res.status(404).json({ message: 'Unknown delivery link' });
    if (['delivered', 'cancelled'].includes(order.status) && req.method !== 'GET')
      return res.status(409).json({ message: 'This delivery is finished', code: 'finished' });
    req.order = order;
    next();
  } catch (err) {
    next(err);
  }
});

// What the livreur needs to deliver: customer, address, destination pin
function driverView(order) {
  const json = order.toJSON();
  const d = order.delivery;
  return {
    id: json.id,
    status: json.status,
    fullName: json.fullName,
    phone: json.phone,
    address: json.address,
    total: json.total,
    pieces: json.items.length,
    driverName: d.driverName,
    destination: d.destination?.lat ? d.destination : null,
    position: d.position?.lat ? d.position : null,
    arriving: Boolean(d.arrivingAt),
    remaining: remaining(order),
  };
}

const send = (res, order) => res.json({ delivery: driverView(order) });

router.get('/:token', (req, res) => send(res, req.order));

// Livreur leaves with the order: the customer is told it is on its way
router.post('/:token/start', async (req, res, next) => {
  try {
    await changeStatus(req.order, 'shipped');
    await req.order.save();
    send(res, req.order);
  } catch (err) {
    next(err);
  }
});

// Live position from the livreur's phone (at most one every 2 seconds per link)
router.post('/:token/position', rateLimit({ limit: 30, windowMs: 60 * 1000, key: (req) => req.params.token }), async (req, res, next) => {
  try {
    const point = { lat: Number(req.body.lat), lng: Number(req.body.lng) };
    if (!isLatLng(point)) return res.status(400).json({ message: 'Invalid location' });
    const { order } = req;
    if (order.status !== 'shipped') return res.status(409).json({ message: 'Start the delivery first', code: 'notStarted' });

    order.delivery.position = { ...point, at: new Date() };
    if (!order.delivery.start?.lat) order.delivery.start = point;
    order.delivery.trail = [...(order.delivery.trail || []), point].slice(-TRAIL_MAX);
    if (isNear(order)) await announceArrival(order); // close to the destination: alert the customer
    await order.save();
    send(res, order);
  } catch (err) {
    next(err);
  }
});

// "I'm arriving" button
router.post('/:token/arriving', async (req, res, next) => {
  try {
    if (req.order.status !== 'shipped') await changeStatus(req.order, 'shipped');
    await announceArrival(req.order);
    await req.order.save();
    send(res, req.order);
  } catch (err) {
    next(err);
  }
});

router.post('/:token/delivered', async (req, res, next) => {
  try {
    await changeStatus(req.order, 'delivered');
    await req.order.save();
    send(res, req.order);
  } catch (err) {
    next(err);
  }
});

export default router;
