import multer from 'multer';
import crypto from 'node:crypto';
import { saveImage } from '../lib/imageStore.js';

export { toPublicPath, deleteImages } from '../lib/imageStore.js';

const ALLOWED = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/avif': '.avif' };

// Photos are kept in memory, then handed to the image store (disk locally, Netlify Blobs online)
export const uploadImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 8 },
  fileFilter: (_req, file, cb) =>
    ALLOWED[file.mimetype] ? cb(null, true) : cb(new Error('Only JPG, PNG, WEBP or AVIF images are allowed')),
}).array('images', 8);

// Saves the uploaded photos and returns their public paths
export async function storeUploads(files = []) {
  return Promise.all(
    files.map((f) =>
      saveImage(`${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ALLOWED[f.mimetype]}`, f.buffer, f.mimetype)
    )
  );
}
