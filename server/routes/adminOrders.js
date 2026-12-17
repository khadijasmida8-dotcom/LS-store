import { Router } from 'express';
import mongoose from 'mongoose';
import Order, { ORDER_STATUSES } from '../models/Order.js';
import Product from '../models/Product.js';
import Box from '../models/Box.js';
import { awardPoints, reversePoints } from '../lib/loyalty.js';
import { changeStatus, newDeliveryToken } from '../lib/delivery.js';
import { cleanPhone, text } from '../lib/validate.js';

const router = Router();

const POPULATE = [
  { path: 'items.product', select: 'status' },
  { path: 'product', select: 'status' },
  { path: 'user', select: 'firstName lastName email role company' },
];

const idOf = (ref) => ref?._id ?? ref;
const productIds = (order) => order.lines().map((l) => idOf(l.product)).filter(Boolean);

// Order as the dashboard needs it: shop status of its pieces and who ordered
function forAdmin(order) {
  const json = order.toJSON();
  const docs = order.items?.length ? order.items.map((l) => l.product) : [order.product];
  const statuses = docs.filter((d) => d?.status).map((d) => d.status);
  json.productStatus = !statuses.length ? 'deleted' : statuses.every((s) => s === 'sold') ? 'sold' : 'available';
  json.items = (json.items || []).map((l) => ({ ...l, product: idOf(l.product) }));
  const u = order.user;
  json.customer = u?.email ? { name: `${u.firstName} ${u.lastName}`, email: u.email, role: u.role, company: u.company?.name } : null;
  delete json.user;
  if (order.delivery?.token) json.delivery = { ...json.delivery, token: order.delivery.token };
  return json;
}

const findForAdmin = (id) => Order.findById(id).populate(POPULATE);

// Revenue & sales: every order Khadija marked as sold
router.get('/sales', async (_req, res, next) => {
  try {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const sales = await Order.find({ soldAt: { $exists: true } }).sort({ soldAt: -1 }).limit(1000);
    const revenue = (list) => list.reduce((total, o) => total + (o.soldPrice || 0), 0);
    const pieces = (list) => list.reduce((total, o) => total + o.lines().length, 0);
    const thisMonth = sales.filter((o) => o.soldAt >= monthStart);
    res.json({
      totals: {
        revenue: revenue(sales),
        count: pieces(sales),
        monthRevenue: revenue(thisMonth),
        monthCount: pieces(thisMonth),
      },
      sales: sales.map((o) => o.toJSON()),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const filter = ORDER_STATUSES.includes(req.query.status) ? { status: req.query.status } : {};
    const orders = await Order.find(filter).select('-delivery.trail').sort({ createdAt: -1 }).limit(500).populate(POPULATE);
    res.json({ orders: orders.map(forAdmin) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Not found' });
    if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ message: 'Invalid status' });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Not found' });

    // Keeps the tracking timeline, gives back points on cancel and tells the customer
    await changeStatus(order, status);
    await order.save();
    res.json({ order: forAdmin(await findForAdmin(order._id)) });
  } catch (err) {
    next(err);
  }
});

// Delivery: livreur and promised window. Creates the secret link the livreur uses to share their position.
router.patch('/:id/delivery', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Not found' });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Not found' });

    const driverName = text(req.body.driverName);
    const driverPhone = cleanPhone(req.body.driverPhone);
    if (driverName.length < 2) return res.status(400).json({ message: 'Enter the livreur name' });
    if (!driverPhone) return res.status(400).json({ message: 'Enter a valid livreur phone number' });
    const from = req.body.windowFrom ? new Date(req.body.windowFrom) : null;
    const to = req.body.windowTo ? new Date(req.body.windowTo) : null;
    if ((from && isNaN(from)) || (to && isNaN(to)) || (from && to && to <= from))
      return res.status(400).json({ message: 'The delivery window is not valid' });

    Object.assign(order.delivery, { driverName, driverPhone, windowFrom: from || undefined, windowTo: to || undefined });
    order.delivery.token ||= newDeliveryToken();
    await order.save();
    res.json({ order: forAdmin(await findForAdmin(order._id)) });
  } catch (err) {
    next(err);
  }
});
// A box can only be sold while all its pieces are on sale: when pieces are sold (alone or in another box)
// every box containing them becomes sold, and it comes back once all its pieces are available again
async function syncBoxes(productIds) {
  const boxes = await Box.find({ products: { $in: productIds }, status: { $in: ['available', 'sold'] } }).populate('products', 'status');
  for (const box of boxes) {
    const complete = box.products.every((p) => p?.status === 'available');
    const next = complete ? 'available' : 'sold';
    if (box.status !== next) await Box.updateOne({ _id: box._id }, { status: next });
  }
}
// Sold button: marks the ordered pieces as sold in the shop and gives the customer fidelity points
// (or puts the pieces back on sale and takes the points back)
router.patch('/:id/sold', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Not found' });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Not found' });
    const ids = productIds(order);
    if (!(await Product.exists({ _id: { $in: ids } }))) return res.status(410).json({ message: 'This product has been deleted' });

    if (req.body.sold !== false) {
      if (order.status === 'cancelled') return res.status(400).json({ message: 'A cancelled order cannot be sold' });
      await Product.updateMany({ _id: { $in: ids } }, { status: 'sold' });
      if (order.box) await Box.updateOne({ _id: order.box }, { status: 'sold' });
       await syncBoxes(ids);
      if (!order.soldAt) {
        order.soldAt = new Date();
        order.soldPrice = order.amount();
        await awardPoints(order);
        await order.save();
      }
    } else {
      await Product.updateMany({ _id: { $in: ids } }, { status: 'available' });
      if (order.box) await Box.updateOne({ _id: order.box, status: 'sold' }, { status: 'available' });
       await syncBoxes(ids);
      // Back on sale: remove every sale of these pieces from Revenue & sales, with its points
      const sold = await Order.find({ soldAt: { $exists: true }, $or: [{ 'items.product': { $in: ids } }, { product: { $in: ids } }] });
      for (const o of sold) {
        await reversePoints(o);
        o.soldAt = undefined;
        o.soldPrice = undefined;
        await o.save();
      }
    }
    res.json({ order: forAdmin(await findForAdmin(order._id)) });
  } catch (err) {
    next(err);
  }
});

export default router;
