import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import LoyaltyEntry from '../models/LoyaltyEntry.js';
import Notification from '../models/Notification.js';
import Order from '../models/Order.js';
import { tierFor } from '../../shared/rules.mjs';

const router = Router();
router.use(protect);

// Fidelity card: balance, tier and history
router.get('/loyalty', async (req, res, next) => {
  try {
    const history = await LoyaltyEntry.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
    const { points, lifetimePoints } = req.user;
    res.json({ points, lifetimePoints, ...tierFor(lifetimePoints), history });
  } catch (err) {
    next(err);
  }
});

router.get('/notifications', async (req, res, next) => {
  try {
    const [notifications, unread, activeDelivery] = await Promise.all([
      Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30),
      Notification.countDocuments({ user: req.user._id, read: false }),
      Order.exists({ user: req.user._id, status: 'shipped' }),
    ]);
    // activeDelivery: the site checks for messages more often while a livreur is on the way
    res.json({ notifications, unread, activeDelivery: Boolean(activeDelivery) });
  } catch (err) {
    next(err);
  }
});

router.post('/notifications/read', async (req, res, next) => {
  try {
    await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
