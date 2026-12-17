import { Router } from 'express';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Box from '../models/Box.js';
import Order from '../models/Order.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { protect } from '../middleware/auth.js';
import { cleanPhone, text } from '../lib/validate.js';
import { spendPoints, unspendPoints, logRedeemed } from '../lib/loyalty.js';
import { trackingView } from '../lib/delivery.js';
import { BULK, LOYALTY, bulkRate, isLatLng, maxRedeemable, pointsEarnedFor, pointsValue, roundMoney } from '../../shared/rules.mjs';

const router = Router();

// Customers must be logged in to order and to see their orders
router.use(protect);

const fail = (status, message, code, extra) => ({ error: { status, body: { message, code, ...extra } } });
const sum = (lines) => roundMoney(lines.reduce((total, l) => total + l.price, 0));

// Snapshot of a piece, stored in the order
const lineOf = (p) => ({
  product: p._id, name: p.name, brand: p.brand, price: p.price, size: p.size,
  category: p.category, type: p.type, image: p.images[0],
});

function readContact(body) {
  const contact = { fullName: text(body.fullName), address: text(body.address), phone: cleanPhone(body.phone) };
  if (contact.fullName.length < 2) return fail(400, 'Enter your full name', 'fullName');
  if (contact.address.length < 5) return fail(400, 'Enter your full address', 'address');
  if (!contact.phone) return fail(400, 'Enter a valid phone number', 'phone');
  return { contact };
}

// One piece from the shop. Pieces inside an outfit box are only sold with their box.
async function pieceOrder(productId) {
  if (!mongoose.isValidObjectId(productId)) return fail(400, 'Unknown product', 'product');
    const product = await Product.findOne({ _id: productId, status: 'available' });
  if (!product) return fail(409, 'Sorry, this piece is no longer available', 'sold');
  const items = [lineOf(product)];
  return { kind: 'piece', items, subtotal: sum(items), discount: 0 };
}

// A full outfit box: every piece must still be on sale
async function boxOrder(boxId) {
  if (!mongoose.isValidObjectId(boxId)) return fail(400, 'Unknown box', 'product');
  const box = await Box.findOne({ _id: boxId, status: 'available' }).populate('products');
  const pieces = box?.products.filter((p) => p?.status === 'available') || [];
  if (!box || pieces.length !== box.products.length) return fail(409, 'Sorry, this box is no longer available', 'sold');
  const items = pieces.map(lineOf);
  const subtotal = sum(items);
  return { kind: 'box', items, box: box._id, boxName: box.name, subtotal, discount: roundMoney(Math.max(0, subtotal - box.price)) };
}

// Bulk order: approved business accounts only, discount grows with the number of pieces
async function bulkOrder(user, productIds) {
  if (user.role !== 'business' || user.businessStatus !== 'approved')
    return fail(403, 'Bulk orders are for approved business accounts', 'business');
  const ids = [...new Set(Array.isArray(productIds) ? productIds.map(String) : [])];
  if (ids.length < BULK.minPieces || ids.length > BULK.maxPieces || !ids.every(mongoose.isValidObjectId))
    return fail(400, `A bulk order needs between ${BULK.minPieces} and ${BULK.maxPieces} pieces`, 'bulkSize');
   const products = await Product.find({ _id: { $in: ids }, status: 'available' });
  if (products.length !== ids.length) {
    const found = new Set(products.map((p) => p.id));
    return fail(409, 'Some pieces are no longer available', 'unavailable', { ids: ids.filter((id) => !found.has(id)) });
  }
  const items = products.map(lineOf);
  const subtotal = sum(items);
  return { kind: 'bulk', items, subtotal, discount: roundMoney(subtotal * bulkRate(items.length)) };
}

// Per account (many customers can share one mobile IP)
const orderLimit = rateLimit({ limit: 10, windowMs: 10 * 60 * 1000, key: (req) => String(req.user._id) });

router.post('/', orderLimit, async (req, res, next) => {
  try {
    const { contact, error: contactError } = readContact(req.body);
    if (contactError) return res.status(contactError.status).json(contactError.body);

    const { body } = req;
    const built = body.boxId !== undefined ? await boxOrder(body.boxId)
      : body.productIds !== undefined ? await bulkOrder(req.user, body.productIds)
      : await pieceOrder(body.productId);
    if (built.error) return res.status(built.error.status).json(built.error.body);

    // Fidelity points used as a discount (customers only)
    const toPay = roundMoney(built.subtotal - built.discount);
    const pointsUsed = Number(body.usePoints) || 0;
    if (pointsUsed) {
      const allowed = req.user.role === 'customer' && Number.isInteger(pointsUsed) && pointsUsed > 0
        && pointsUsed % LOYALTY.redeemStep === 0 && pointsUsed <= maxRedeemable(req.user.points, toPay);
      if (!allowed || !(await spendPoints(req.user._id, pointsUsed)))
        return res.status(400).json({ message: 'You cannot use this many points on this order', code: 'points' });
    }
    const pointsDiscount = pointsValue(pointsUsed);

    let order;
    try {
      order = await Order.create({
        ...built, ...contact, user: req.user._id, pointsUsed, pointsDiscount, total: roundMoney(toPay - pointsDiscount),
        statusHistory: [{ status: 'new', at: new Date() }],
      });
    } catch (err) {
      if (pointsUsed) await unspendPoints(req.user._id, pointsUsed); // order failed: give the points back
      throw err;
    }
    if (pointsUsed) await logRedeemed(order);

    res.status(201).json({
      order: {
        id: order.id,
        createdAt: order.createdAt,
        total: order.total,
        pointsUsed,
        // Shown in the thank-you message; points are added once the order is confirmed as sold
        pointsToEarn: req.user.role === 'customer' ? pointsEarnedFor(order.total) : 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

// My orders: the logged-in user's own orders (never anyone else's)
router.get('/mine', async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).select('-delivery.trail').sort({ createdAt: -1 }).limit(200);
    res.json({ orders: orders.map((o) => o.toJSON()) });
  } catch (err) {
    next(err);
  }
});

// Only the customer's own order
const findMine = (req) =>
  mongoose.isValidObjectId(req.params.id) ? Order.findOne({ _id: req.params.id, user: req.user._id }) : null;

// Tracking page: timeline, livreur and live position
router.get('/:id/tracking', async (req, res, next) => {
  try {
    const order = await findMine(req);
    if (!order) return res.status(404).json({ message: 'Not found' });
    res.json({ tracking: trackingView(order) });
  } catch (err) {
    next(err);
  }
});

// The customer pins where they want to be delivered
router.put('/:id/destination', async (req, res, next) => {
  try {
    const point = { lat: Number(req.body.lat), lng: Number(req.body.lng) };
    if (!isLatLng(point)) return res.status(400).json({ message: 'Invalid location' });
    const order = await findMine(req);
    if (!order) return res.status(404).json({ message: 'Not found' });
    if (['delivered', 'cancelled'].includes(order.status))
      return res.status(409).json({ message: 'This order can no longer be changed' });
    order.delivery.destination = point;
    await order.save();
    res.json({ tracking: trackingView(order) });
  } catch (err) {
    next(err);
  }
});

export default router;
