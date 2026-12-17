import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';

// One line of fidelity card history (positive = points added, negative = points removed)
const loyaltyEntrySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    points: { type: Number, required: true },
    reason: { type: String, enum: ['earned', 'redeemed', 'refunded', 'reversed'], required: true },
  },
  { timestamps: true }
);

loyaltyEntrySchema.index({ user: 1, createdAt: -1 });
cleanJSON(loyaltyEntrySchema);

export default mongoose.model('LoyaltyEntry', loyaltyEntrySchema);
