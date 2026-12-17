// Shrinks a photo in the browser before upload (phone photos are often 3–8 MB).
// Keeps uploads small enough for Netlify Functions (~6 MB per request) and makes the shop load faster.
const MAX_SIDE = 1600;
const QUALITY = 0.82;

export async function shrinkImage(file) {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();

    const toBlob = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
    let blob = await toBlob('image/webp');
    let ext = 'webp';
    if (!blob || blob.type !== 'image/webp') {
      blob = await toBlob('image/jpeg');
      ext = 'jpg';
    }
    if (!blob || blob.size >= file.size) return file; // already small enough
    const base = file.name.replace(/\.[^.]+$/, '') || 'photo';
    return new File([blob], `${base}.${ext}`, { type: blob.type });
  } catch {
    return file; // browser could not read it; upload the original
  }
}
