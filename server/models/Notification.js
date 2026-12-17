import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';

// Messages shown to a user on the website. The text is translated in the browser from `kind` + `data`.
const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: ['thanks', 'business_approved', 'business_rejected', 'out_for_delivery', 'arriving', 'delivered'], required: true },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, createdAt: -1 });
cleanJSON(notificationSchema);

export default mongoose.model('Notification', notificationSchema);
