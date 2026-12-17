import { Router } from 'express';
import mongoose from 'mongoose';
import Product, { CATEGORIES } from '../models/Product.js';
import Box from '../models/Box.js';
import { uploadImages, storeUploads, deleteImages } from '../middleware/upload.js';

const router = Router();

const FIELDS = ['name', 'brand', 'category', 'type', 'size', 'condition', 'price', 'originalPrice', 'description', 'status'];

function pickFields(body) {
  const data = {};
  for (const f of FIELDS) if (body[f] !== undefined) data[f] = body[f];
  if (data.price !== undefined) data.price = Number(data.price);
  if (data.originalPrice === '') data.originalPrice = undefined;
  else if (data.originalPrice !== undefined) data.originalPrice = Number(data.originalPrice);
  return data;
}

function withUpload(handler) {
  return (req, res, next) =>
    uploadImages(req, res, (err) => {
      if (err) return res.status(400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'Each image must be under 15 MB' : err.message });
      handler(req, res, next);
    });
}

router.get('/', async (req, res, next) => {
  try {
    const filter = CATEGORIES.includes(req.query.category) ? { category: req.query.category } : {};
        const products = await Product.find(filter).sort({ createdAt: -1 }).limit(500);
    const boxes = await Box.find({ products: { $in: products.map((p) => p._id) } }).select('name status products');
    res.json({
      products: products.map((p) => ({
        ...p.toJSON(),
        boxes: boxes.filter((b) => b.products.some((id) => id.equals(p._id))).map((b) => ({ id: b.id, name: b.name, status: b.status })),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', withUpload(async (req, res, next) => {
  let uploaded = [];
  try {
    uploaded = await storeUploads(req.files);
    if (!uploaded.length) return res.status(400).json({ message: 'Add at least one photo' });
    const product = await Product.create({ ...pickFields(req.body), images: uploaded });
    res.status(201).json({ product });
  } catch (err) {
    await deleteImages(uploaded);
    if (err.name === 'ValidationError') return res.status(400).json({ message: Object.values(err.errors)[0].message });
    next(err);
  }
}));

router.put('/:id', withUpload(async (req, res, next) => {
  let uploaded = [];
  try {
    uploaded = await storeUploads(req.files);
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Not found' });
    const product = await Product.findById(req.params.id);
    if (!product) {
      await deleteImages(uploaded);
      return res.status(404).json({ message: 'Not found' });
    }
    let keep = product.images;
    if (req.body.keepImages !== undefined) {
      let wanted;
      try {
        wanted = JSON.parse(req.body.keepImages || '[]');
      } catch {
        wanted = null;
      }
      if (!Array.isArray(wanted)) {
        await deleteImages(uploaded);
        return res.status(400).json({ message: 'Invalid photo list' });
      }
      keep = product.images.filter((img) => wanted.includes(img));
    }
    const images = [...keep, ...uploaded];
    if (!images.length) {
      await deleteImages(uploaded);
      return res.status(400).json({ message: 'Add at least one photo' });
    }
    const removed = product.images.filter((img) => !keep.includes(img));
    Object.assign(product, pickFields(req.body), { images });
    await product.save();
    await deleteImages(removed);
  
    res.json({ product });
  } catch (err) {
    await deleteImages(uploaded);
    if (err.name === 'ValidationError') return res.status(400).json({ message: Object.values(err.errors)[0].message });
    next(err);
  }
}));

router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Not found' });
       const inBox = await Box.exists({ products: req.params.id });
    if (inBox) return res.status(409).json({ message: 'This piece is in an outfit box. Remove it from the box first.' });
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ message: 'Not found' });
    await deleteImages(product.images);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
