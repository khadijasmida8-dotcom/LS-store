import mongoose from 'mongoose';
import { cleanJSON } from './toJSON.js';

export const ORDER_STATUSES = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];
export const ORDER_KINDS = ['piece', 'box', 'bulk'];

// Copy of a piece at order time, so the order stays readable even if the product is edited or deleted
const lineSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    name: String,
    brand: String,
    price: Number,
    size: String,
    category: String,
    type: { type: String }, // written this way because "type" is a reserved word in Mongoose schemas
    image: String,
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ORDER_KINDS, default: 'piece' },
    items: { type: [lineSchema], default: undefined },
    box: { type: mongoose.Schema.Types.ObjectId, ref: 'Box' },
    boxName: String,

    // Price breakdown: subtotal (pieces) − discount (box or bulk) − pointsDiscount (fidelity) = total
    subtotal: { type: Number, min: 0 },
    discount: { type: Number, min: 0, default: 0 },
    pointsUsed: { type: Number, min: 0, default: 0 },
    pointsDiscount: { type: Number, min: 0, default: 0 },
    pointsRefunded: { type: Boolean, default: false },
    total: { type: Number, min: 0 },

    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    address: { type: String, required: true, trim: true, minlength: 5, maxlength: 300 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    status: { type: String, enum: ORDER_STATUSES, default: 'new', index: true },
    // Set when Khadija clicks "Sold": counts in Revenue & sales and gives fidelity points
    soldAt: { type: Date, index: true },
    soldPrice: { type: Number, min: 0 },
    pointsEarned: { type: Number, min: 0, default: 0 },

    // Each status with the time it was reached (for the tracking timeline)
    statusHistory: { type: [{ status: String, at: Date, _id: false }], default: undefined },

    // Delivery: livreur, promised window and live position
    delivery: {
      token: { type: String, index: { unique: true, sparse: true } }, // secret link given to the livreur
      driverName: { type: String, trim: true, maxlength: 60 },
      driverPhone: { type: String, trim: true, maxlength: 20 },
      windowFrom: Date,
      windowTo: Date,
      destination: { lat: Number, lng: Number }, // pinned by the customer on the map
      start: { lat: Number, lng: Number }, // where the livreur started
      position: { lat: Number, lng: Number, at: Date },
      trail: { type: [{ lat: Number, lng: Number, _id: false }], default: undefined },
      arrivingAt: Date, // when the "arriving" alert was sent
    },

    // Single-piece orders placed before boxes and bulk orders existed
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    item: { name: String, brand: String, price: Number, size: String, category: String, type: { type: String }, image: String },
  },
  { timestamps: true }
);

orderSchema.index({ 'items.product': 1 });
orderSchema.index({ product: 1 });

// The pieces of this order, whether it is a new-style order (items) or an older single-piece one
orderSchema.methods.lines = function () {
  if (this.items?.length) return this.items.map((l) => l.toObject());
  const { item, product } = this.toObject({ depopulate: true });
  return item?.name ? [{ ...item, product }] : [];
};

orderSchema.methods.amount = function () {
  return this.total ?? this.item?.price ?? 0;
};

// Older orders are given the same shape as new ones, so the React app has one format to read
cleanJSON(orderSchema, (ret, doc) => {
  if (!ret.items?.length && ret.item?.name) ret.items = [{ ...ret.item, product: ret.product }];
  ret.subtotal ??= ret.item?.price;
  ret.total ??= ret.item?.price;
  delete ret.item;
  delete ret.product;
  if (ret.delivery) delete ret.delivery.token; // only the admin and the livreur may see it
  ret.statusHistory ??= [{ status: 'new', at: ret.createdAt }];
  return ret;
});

export default mongoose.model('Order', orderSchema);
