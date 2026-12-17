// Fidelity card operations. Points move only here, and every move is written to the card history.
import User from '../models/User.js';
import LoyaltyEntry from '../models/LoyaltyEntry.js';
import Notification from '../models/Notification.js';
import { pointsEarnedFor } from '../../shared/rules.mjs';

const log = (user, order, points, reason) => LoyaltyEntry.create({ user, order, points, reason });

// Order marked as sold: give the customer their points and a thank-you message (once per order)
export async function awardPoints(order) {
  if (!order.user || order.pointsEarned) return;
  const points = pointsEarnedFor(order.soldPrice);
  if (!points) return;
  const user = await User.findOneAndUpdate(
    { _id: order.user, role: 'customer' },
    { $inc: { points, lifetimePoints: points } },
    { new: true }
  );
  if (!user) return; // business and admin accounts do not collect points
  order.pointsEarned = points;
  await Promise.all([
    log(user._id, order._id, points, 'earned'),
    Notification.create({
      user: user._id,
      kind: 'thanks',
      data: { points, balance: user.points, total: order.soldPrice, order: order._id },
    }),
  ]);
}

// Sale undone: take the points back
export async function reversePoints(order) {
  if (!order.pointsEarned) return;
  const points = order.pointsEarned;
  await User.updateOne({ _id: order.user }, { $inc: { points: -points, lifetimePoints: -points } });
  await log(order.user, order._id, -points, 'reversed');
  order.pointsEarned = 0;
}

// Spends points only if the balance covers them (checked and updated in one step, so it cannot go negative)
export async function spendPoints(userId, points) {
  const res = await User.updateOne({ _id: userId, points: { $gte: points } }, { $inc: { points: -points } });
  return res.modifiedCount === 1;
}

export const unspendPoints = (userId, points) => User.updateOne({ _id: userId }, { $inc: { points } });

export const logRedeemed = (order) => log(order.user, order._id, -order.pointsUsed, 'redeemed');

// Order cancelled: points the customer spent on it go back on their card
export async function refundSpentPoints(order) {
  if (!order.pointsUsed || order.pointsRefunded) return;
  await unspendPoints(order.user, order.pointsUsed);
  await log(order.user, order._id, order.pointsUsed, 'refunded');
  order.pointsRefunded = true;
}

// Cancellation undone: the discount applies again, so the points are spent again
export async function respendPoints(order) {
  if (!order.pointsRefunded) return;
  await unspendPoints(order.user, -order.pointsUsed);
  await logRedeemed(order);
  order.pointsRefunded = false;
}
