import { Router } from 'express';
import User from '../models/User.js';
import Product from '../models/Product.js';
import adminProducts from './adminProducts.js';
import adminOrders from './adminOrders.js';
import adminBoxes from './adminBoxes.js';
import Box from '../models/Box.js';
import Notification from '../models/Notification.js';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import { protect, adminOnly } from '../middleware/auth.js';

const router = Router();
router.use(protect, adminOnly);
router.use('/products', adminProducts);
router.use('/orders', adminOrders);
router.use('/boxes', adminBoxes);

router.get('/stats', async (_req, res, next) => {
  try {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [customers, admins, newThisWeek, products, men, women, sold, orders, newOrders, boxes, pendingBusinesses] = await Promise.all([
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'admin' }),
      User.countDocuments({ role: 'customer', createdAt: { $gte: weekAgo } }),
      Product.countDocuments({ status: 'available' }),
      Product.countDocuments({ category: 'men' }),
      Product.countDocuments({ category: 'women' }),
      Product.countDocuments({ status: 'sold' }),
      Order.countDocuments({ status: { $ne: 'cancelled' } }),
      Order.countDocuments({ status: 'new' }),
      Box.countDocuments({ status: 'available' }),
      User.countDocuments({ role: 'business', businessStatus: 'pending' }),
    ]);
    res.json({ customers, admins, newThisWeek, products, men, women, sold, orders, newOrders, boxes, pendingBusinesses });
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (_req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 }).limit(50);
    res.json({ users: users.map((u) => ({ ...u.toPublic(), createdAt: u.createdAt })) });
  } catch (err) {
    next(err);
  }
});

// Business accounts (companies buying in bulk), waiting ones first
router.get('/businesses', async (_req, res, next) => {
  try {
    const businesses = await User.find({ role: 'business' }).sort({ createdAt: -1 }).limit(200);
    const order = { pending: 0, approved: 1, rejected: 2 };
    const list = businesses
      .map((u) => ({ ...u.toPublic(), createdAt: u.createdAt }))
      .sort((a, b) => order[a.businessStatus] - order[b.businessStatus]);
    res.json({ businesses: list });
  } catch (err) {
    next(err);
  }
});

router.patch('/businesses/:id', async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Not found' });
    if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ message: 'Invalid status' });
    const user = await User.findOneAndUpdate({ _id: req.params.id, role: 'business' }, { businessStatus: status }, { new: true });
    if (!user) return res.status(404).json({ message: 'Not found' });
    await Notification.create({ user: user._id, kind: `business_${status}`, data: { company: user.company?.name } });
    res.json({ business: { ...user.toPublic(), createdAt: user.createdAt } });
  } catch (err) {
    next(err);
  }
});

export default router;
