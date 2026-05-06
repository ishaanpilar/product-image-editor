import { boxBlur1ch } from "./blur";

// Render product onto a white square canvas with a soft synthetic drop-shadow
// derived from the matte. Output is opaque RGB on white (no alpha).

export interface CompositeInput {
  product: OffscreenCanvas; // RGBA: product on transparent
  matte: ImageData;         // RGBA, only A used
  shadowOpacity: number;    // 0..100
  squareSide: number;       // px
  bbox: { x: number; y: number; w: number; h: number };
  marginPercent: number;    // 0..30
}

export function compositeOnSquare(input: CompositeInput): OffscreenCanvas {
  const { product, matte, shadowOpacity, squareSide, bbox, marginPercent } = input;

  // Square canvas filled with white.
  const out = new OffscreenCanvas(squareSide, squareSide);
  const octx = out.getContext("2d")!;
  octx.fillStyle = "#ffffff";
  octx.fillRect(0, 0, squareSide, squareSide);

  // Compute scale + offset to fit bbox inside (1-margin) of squareSide, centered.
  const margin = marginPercent / 100;
  const targetSize = squareSide * (1 - margin * 2);
  const longest = Math.max(bbox.w, bbox.h);
  const scale = targetSize / longest;
  const drawW = product.width * scale;
  const drawH = product.height * scale;
  const dx = squareSide / 2 - (bbox.x + bbox.w / 2) * scale;
  const dy = squareSide / 2 - (bbox.y + bbox.h / 2) * scale;

  // Build shadow layer from matte alpha.
  if (shadowOpacity > 0) {
    const w = matte.width, h = matte.height;
    const alpha = new Uint8ClampedArray(w * h);
    for (let i = 3, j = 0; i < matte.data.length; i += 4, j++) alpha[j] = matte.data[i];
    const blurR = Math.max(2, Math.round(squareSide * 0.012 / scale));
    const blurred = boxBlur1ch(alpha, w, h, blurR);

    const shadowImg = new ImageData(w, h);
    for (let i = 0, j = 0; i < shadowImg.data.length; i += 4, j++) {
      shadowImg.data[i] = 0;
      shadowImg.data[i + 1] = 0;
      shadowImg.data[i + 2] = 0;
      shadowImg.data[i + 3] = blurred[j];
    }
    const shadowCanvas = new OffscreenCanvas(w, h);
    shadowCanvas.getContext("2d")!.putImageData(shadowImg, 0, 0);

    octx.save();
    octx.globalAlpha = shadowOpacity / 100;
    const yOffset = squareSide * 0.01;
    octx.drawImage(shadowCanvas, dx, dy + yOffset, drawW, drawH);
    octx.restore();
  }

  // Draw product on top.
  octx.drawImage(product, dx, dy, drawW, drawH);

  return out;
}

// Transparent variant of compositeOnSquare: same geometry (square side, bbox
// fit, margin) but no white fill and no shadow. Returns an RGBA canvas with
// the product's matte alpha intact — for "PNG (transparent)" exports.
export function compositeOnSquareTransparent(input: Omit<CompositeInput, "shadowOpacity">): OffscreenCanvas {
  const { product, squareSide, bbox, marginPercent } = input;

  const out = new OffscreenCanvas(squareSide, squareSide);
  const octx = out.getContext("2d")!;
  // Leave canvas transparent — no fill.

  const margin = marginPercent / 100;
  const targetSize = squareSide * (1 - margin * 2);
  const longest = Math.max(bbox.w, bbox.h);
  const scale = targetSize / longest;
  const drawW = product.width * scale;
  const drawH = product.height * scale;
  const dx = squareSide / 2 - (bbox.x + bbox.w / 2) * scale;
  const dy = squareSide / 2 - (bbox.y + bbox.h / 2) * scale;

  octx.imageSmoothingQuality = "high";
  octx.drawImage(product, dx, dy, drawW, drawH);
  return out;
}

export function bboxFromMatte(matte: ImageData): { x: number; y: number; w: number; h: number } {
  const w = matte.width, h = matte.height, d = matte.data;
  let minX = w, minY = h, maxX = 0, maxY = 0;
  let found = false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }
  if (!found) return { x: 0, y: 0, w, h };
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}
