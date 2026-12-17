import { Router } from 'express';
import mongoose from 'mongoose';
import Box from '../models/Box.js';
import Product from '../models/Product.js';
import { withValue, PIECE_FIELDS } from './boxes.js';
import { firstError, text } from '../lib/validate.js';
import { roundMoney } from '../../shared/rules.mjs';

const router = Router();

const notFound = (res) => res.status(404).json({ message: 'Not found' });

// Checks the pieces chosen for a box and returns the box fields, or an error message
async function readBox(body, boxId = null) {
  const ids = [...new Set(Array.isArray(body.products) ? body.products.map(String) : [])];
  if (ids.length < 2 || ids.length > 8) return { error: 'A box needs between 2 and 8 pieces' };
  if (!ids.every(mongoose.isValidObjectId)) return { error: 'Unknown piece' };

  const products = await Product.find({ _id: { $in: ids } });
  if (products.length !== ids.length) return { error: 'Some pieces no longer exist' };
   // A piece can be in several boxes; it only has to be on sale (or already part of this box)
  const current = new Set(boxId ? (await Box.findById(boxId))?.products.map(String) || [] : []);
  const unavailable = products.find((p) => p.status !== 'available' && !current.has(String(p._id)));
  if (unavailable) return { error: `"${unavailable.name}" is not on sale` };
  const category = text(body.category);
  if (products.some((p) => p.category !== category)) return { error: 'All pieces must come from the same section' };

  const price = Number(body.price);
  const value = roundMoney(products.reduce((total, p) => total + p.price, 0));
  if (!(price > 0)) return { error: 'Enter the box price' };
  if (price >= value) return { error: `The box price must be lower than the pieces bought separately (${value} DT)` };

  return {
    fields: {
      name: text(body.name), description: text(body.description), category,
      clothingSize: body.clothingSize, shoeSize: body.shoeSize, status: body.status || 'available',
      products: ids, price,
    },
  };
}



router.get('/', async (_req, res, next) => {
  try {
    const boxes = await Box.find().sort({ createdAt: -1 }).limit(200).populate('products', PIECE_FIELDS);
    res.json({ boxes: boxes.map(withValue) });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { fields, error } = await readBox(req.body);
    if (error) return res.status(400).json({ message: error });
    const box = await Box.create(fields);
    await box.populate('products', PIECE_FIELDS);
    res.status(201).json({ box: withValue(box) });
  } catch (err) {
    if (err.name === 'ValidationError') return res.status(400).json({ message: firstError(err) });
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const box = await Box.findById(req.params.id);
    if (!box) return notFound(res);
    const { fields, error } = await readBox(req.body, box._id);
    if (error) return res.status(400).json({ message: error });

    Object.assign(box, fields);
    await box.save();
    await box.populate('products', PIECE_FIELDS);
    res.json({ box: withValue(box) });
  } catch (err) {
    if (err.name === 'ValidationError') return res.status(400).json({ message: firstError(err) });
    next(err);
  }
});

// Deleting a box puts its pieces back in the shop as single pieces
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const box = await Box.findByIdAndDelete(req.params.id);
    if (!box) return notFound(res);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
