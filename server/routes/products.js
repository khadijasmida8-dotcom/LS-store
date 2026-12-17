import { Router } from 'express';
import mongoose from 'mongoose';
import Product, { CATEGORIES } from '../models/Product.js';
import Box from '../models/Box.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
       // Pieces stay in the shop even when they are part of one or more boxes
    const filter = { status: { $in: ['available', 'sold'] } };
    if (CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
    if (typeof req.query.type === 'string' && req.query.type) filter.type = req.query.type;
    const products = await Product.find(filter).sort({ status: 1, createdAt: -1 }).limit(200);
    res.json({ products });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Not found' });
        const product = await Product.findOne({ _id: req.params.id, status: { $ne: 'hidden' } });
    if (!product) return res.status(404).json({ message: 'Not found' });
    // Boxes this piece is also sold in (the piece itself can still be bought alone)
    const boxes = await Box.find({ products: product._id, status: 'available' }).select('name price status');
    res.json({ product: { ...product.toJSON(), boxes: boxes.map((b) => b.toJSON()) } });
  } catch (err) {
    next(err);
  }
});

export default router;
