// Product photo storage.
// - Locally: files in server/uploads/products
// - On Netlify (IMAGE_STORE=netlify): Netlify Blobs, because Netlify does not keep files written by the server
import path from 'node:path';
import fs from 'node:fs/promises';
import { getStore } from '@netlify/blobs';

const UPLOAD_DIR = path.resolve('uploads/products');
const PUBLIC_PREFIX = '/uploads/products/';
const TYPES = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif' };
const SAFE_NAME = /^[\w-]+\.(jpg|png|webp|avif)$/;

const useBlobs = () => process.env.IMAGE_STORE === 'netlify';
const blobs = () => getStore('product-images');

export const toPublicPath = (name) => PUBLIC_PREFIX + name;

export async function saveImage(name, buffer, contentType) {
  if (useBlobs()) {
    await blobs().set(name, buffer, { metadata: { contentType } });
  } else {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    await fs.writeFile(path.join(UPLOAD_DIR, name), buffer);
  }
  return toPublicPath(name);
}

export async function deleteImages(paths = []) {
  const names = paths.filter((p) => p.startsWith(PUBLIC_PREFIX)).map((p) => path.basename(p));
  await Promise.all(
    names.map((name) =>
      (useBlobs() ? blobs().delete(name) : fs.unlink(path.join(UPLOAD_DIR, name))).catch(() => {})
    )
  );
}

export async function serveImage(req, res, next) {
  const { name } = req.params;
  if (!SAFE_NAME.test(name)) return res.status(404).end();
  try {
    let body;
    if (useBlobs()) {
      const data = await blobs().get(name, { type: 'arrayBuffer' });
      if (!data) return res.status(404).end();
      body = Buffer.from(data);
    } else {
      body = await fs.readFile(path.join(UPLOAD_DIR, name)).catch(() => null);
      if (!body) return res.status(404).end();
    }
    res.set({
      'Content-Type': TYPES[path.extname(name)] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
    res.send(body);
  } catch (err) {
    next(err);
  }
}
