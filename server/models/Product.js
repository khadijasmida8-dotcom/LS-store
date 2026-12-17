import mongoose from 'mongoose';
import { CATALOG, ALL_TYPES } from './catalog.js';
import { cleanJSON } from './toJSON.js';

export const CATEGORIES = ['men', 'women'];
export const TYPES = ALL_TYPES;
export const CONDITIONS = ['new_with_tags', 'excellent', 'very_good', 'good'];
export const STATUSES = ['available', 'sold', 'hidden'];

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    brand: { type: String, required: true, trim: true, maxlength: 60 },
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    type: {
      type: String,
      required: [true, 'Choose what kind of item this is'],
      enum: TYPES,
      validate: {
        validator(value) {
          return (CATALOG[this.category] || []).includes(value);
        },
        message: 'This type does not exist in this section',
      },
    },
    size: { type: String, trim: true, maxlength: 20, default: '' },
    condition: { type: String, enum: CONDITIONS, default: 'excellent' },
    price: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, min: 0 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    images: { type: [String], default: [] },
    status: { type: String, enum: STATUSES, default: 'available', index: true },
  
  },
  { timestamps: true }
);

// Shop listing: by section, newest first
productSchema.index({ category: 1, status: 1, createdAt: -1 });

cleanJSON(productSchema);

export default mongoose.model('Product', productSchema);
