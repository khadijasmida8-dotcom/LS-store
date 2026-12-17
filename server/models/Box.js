import mongoose from 'mongoose';
import { CLOTHING_SIZES, SHOE_SIZES } from '../../shared/rules.mjs';
import { CATEGORIES } from './Product.js';
import { cleanJSON } from './toJSON.js';

export const BOX_STATUSES = ['available', 'sold', 'hidden'];

// An outfit box: several real shop pieces sold together, for less than buying them one by one
const boxSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    category: { type: String, enum: CATEGORIES, required: true },
    clothingSize: { type: String, enum: { values: CLOTHING_SIZES, message: 'Choose a clothing size' }, required: true },
    shoeSize: { type: String, enum: { values: SHOE_SIZES, message: 'Choose a shoe size' }, required: true },
    products: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
      validate: { validator: (list) => list.length >= 2 && list.length <= 8, message: 'A box needs between 2 and 8 pieces' },
    },
    price: { type: Number, required: true, min: 0 },
    status: { type: String, enum: BOX_STATUSES, default: 'available' },
  },
  { timestamps: true }
);

// The size finder looks boxes up by section + sizes
boxSchema.index({ status: 1, category: 1, clothingSize: 1, shoeSize: 1 });
// Finds every box that contains a given piece (a piece can be in several boxes)
boxSchema.index({ products: 1 });

cleanJSON(boxSchema);

export default mongoose.model('Box', boxSchema);
