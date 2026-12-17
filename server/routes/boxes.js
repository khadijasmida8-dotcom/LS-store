import { Router } from 'express';
import mongoose from 'mongoose';
import Box from '../models/Box.js';
import { CATEGORIES } from '../models/Product.js';
import { CLOTHING_SIZES, SHOE_SIZES, roundMoney } from '../../shared/rules.mjs';

const router = Router();
const PIECE_FIELDS = 'name brand price size type images status';
// The box page also shows each piece's details when the customer opens the box
const PIECE_DETAILS = `${PIECE_FIELDS} originalPrice condition description`;

// Adds what the pieces would cost one by one, so the shop can show the saving
function withValue(box) {
  const json = box.toJSON();
  json.value = roundMoney(box.products.reduce((total, p) => total + (p?.price || 0), 0));
  json.saving = roundMoney(Math.max(0, json.value - box.price));
  return json;
}

// Size finder: GET /api/boxes?category=men&size=M&shoeSize=42
router.get('/', async (req, res, next) => {
  try {
    const { category, size, shoeSize } = req.query;
    const filter = { status: 'available' };
    if (CATEGORIES.includes(category)) filter.category = category;
    if (CLOTHING_SIZES.includes(size)) filter.clothingSize = size;
    if (SHOE_SIZES.includes(shoeSize)) filter.shoeSize = shoeSize;
    const boxes = await Box.find(filter).sort({ createdAt: -1 }).limit(60).populate('products', PIECE_FIELDS);
    res.json({ boxes: boxes.map(withValue) });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Not found' });
    const box = await Box.findOne({ _id: req.params.id, status: { $ne: 'hidden' } }).populate('products', PIECE_DETAILS);
    if (!box) return res.status(404).json({ message: 'Not found' });
    res.json({ box: withValue(box) });
  } catch (err) {
    next(err);
  }
});

export { withValue, PIECE_FIELDS };
export default router;
