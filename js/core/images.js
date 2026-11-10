/* Import, redimensionnement et rendu des photos */
import { drawItems } from '../draw/render.js';

const MAX_SIDE = 2400;       // résolution de travail : assez pour lire une étiquette, léger à stocker
const JPEG_QUALITY = 0.86;

export const canvasToBlob = (c, q = 0.85, type = 'image/jpeg') => new Promise(r => c.toBlob(r, type, q));
export async function canvasToBytes(c, q = 0.82) { return new Uint8Array(await (await canvasToBlob(c, q)).arrayBuffer()); }

export function canvasThumb(src, max = 360) {
  const k = Math.min(1, max / Math.max(src.width, src.height));
  const c = document.createElement('canvas');
  c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.75);
}

/** Fichier image → { blob, w, h, thumb } à la résolution de travail, orientation EXIF corrigée. */
export async function fileToPhoto(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').drawImage(bmp, 0, 0, w, h);
  if (bmp.close) bmp.close();
  return { blob: await canvasToBlob(c, JPEG_QUALITY), w, h, thumb: canvasThumb(c) };
}

/** Photo + annotations aplaties dans un canvas (export PDF, ZIP, vignettes). */
export async function renderAnnotated(photo, maxDim = MAX_SIDE, { icons = true } = {}) {
  const bmp = await createImageBitmap(photo.blob);
  const k = Math.min(1, maxDim / Math.max(photo.w, photo.h));
  const c = document.createElement('canvas');
  c.width = Math.round(photo.w * k); c.height = Math.round(photo.h * k);
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.scale(k, k); x.drawImage(bmp, 0, 0, photo.w, photo.h);
  if (bmp.close) bmp.close();
  drawItems(x, photo.items || [], photo.w, photo.h, { icons });
  return c;
}

/** Image quelconque → dataURL JPEG carrée ou ajustée (logo, icône perso). */
export async function fileToDataURL(file, { max = 400, square = false, bg = '#ffffff' } = {}) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const c = document.createElement('canvas'), x = c.getContext('2d');
  if (square) {
    const side = Math.min(bmp.width, bmp.height); c.width = c.height = Math.min(max, side);
    x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, c.width, c.height);
  } else {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(bmp, 0, 0, c.width, c.height);
  }
  if (bmp.close) bmp.close();
  return c.toDataURL('image/jpeg', 0.88);
}

export const loadImage = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
