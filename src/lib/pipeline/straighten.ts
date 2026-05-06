// Rotate an image by an arbitrary small angle, expanding the canvas to fit.
// Browser Canvas2D handles bicubic-quality rotation at high quality setting.
//
// Auto-suggest uses a Sobel edge map + 1D Hough vote for near-horizontal lines
// to estimate the dominant tilt. Conservative: only suggests if the vote is
// clearly above noise floor.

import { makeOffscreen } from "./decode";

export function rotateBitmap(
  bitmap: ImageBitmap,
  angleDeg: number,
  fillStyle = "#808080"
): OffscreenCanvas {
  const w = bitmap.width;
  const h = bitmap.height;
  if (Math.abs(angleDeg) < 0.001) {
    const c = makeOffscreen(w, h);
    c.getContext("2d")!.drawImage(bitmap, 0, 0);
    return c;
  }
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const newW = Math.ceil(w * cos + h * sin);
  const newH = Math.ceil(w * sin + h * cos);

  const out = makeOffscreen(newW, newH);
  const ctx = out.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = fillStyle;
  ctx.fillRect(0, 0, newW, newH);
  ctx.translate(newW / 2, newH / 2);
  ctx.rotate(rad);
  ctx.drawImage(bitmap, -w / 2, -h / 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return out;
}

// Auto-suggest the straighten angle using a small Hough vote.
// Returns degrees in [-15, +15], or null if no strong signal.
export async function suggestStraightenAngle(
  bitmap: ImageBitmap
): Promise<number | null> {
  // Downsample for speed — Hough on full-res is slow and unnecessary.
  const target = 600;
  const scale = Math.min(1, target / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.floor(bitmap.width * scale));
  const h = Math.max(1, Math.floor(bitmap.height * scale));
  const small = makeOffscreen(w, h);
  const sctx = small.getContext("2d", { willReadFrequently: true })!;
  sctx.drawImage(bitmap, 0, 0, w, h);
  const img = sctx.getImageData(0, 0, w, h);
  const d = img.data;

  // Luminance buffer
  const lum = new Float32Array(w * h);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    lum[j] = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
  }

  // Sobel — keep only strong edges with predominantly vertical gradient
  // (i.e. near-horizontal lines, which are what we want to straighten to).
  const angles: number[] = [];
  const mags: number[] = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx =
        -lum[i - w - 1] - 2 * lum[i - 1] - lum[i + w - 1] +
         lum[i - w + 1] + 2 * lum[i + 1] + lum[i + w + 1];
      const gy =
        -lum[i - w - 1] - 2 * lum[i - w] - lum[i - w + 1] +
         lum[i + w - 1] + 2 * lum[i + w] + lum[i + w + 1];
      const mag = Math.hypot(gx, gy);
      if (mag < 80) continue;
      // Edge orientation perpendicular to gradient.
      // Convert gradient angle to edge angle and constrain to [-90, +90].
      const edgeAng = (Math.atan2(gy, gx) * 180) / Math.PI - 90;
      let normalized = edgeAng;
      while (normalized > 90) normalized -= 180;
      while (normalized < -90) normalized += 180;
      // Only count edges close to horizontal (within ±15°).
      if (Math.abs(normalized) > 15) continue;
      angles.push(normalized);
      mags.push(mag);
    }
  }

  if (angles.length < 50) return null;

  // Build histogram of angles weighted by magnitude, 0.25° bins.
  const bins = 121; // -15 to +15 in 0.25° steps = 121 bins
  const histo = new Float32Array(bins);
  for (let i = 0; i < angles.length; i++) {
    const idx = Math.round((angles[i] + 15) / 0.25);
    if (idx < 0 || idx >= bins) continue;
    histo[idx] += mags[i];
  }

  // Find the peak.
  let peakIdx = 0, peakVal = 0, total = 0;
  for (let i = 0; i < bins; i++) {
    total += histo[i];
    if (histo[i] > peakVal) { peakVal = histo[i]; peakIdx = i; }
  }
  const peakAngle = peakIdx * 0.25 - 15;

  // Reject if the peak is weak (less than 4× the mean bin) — means no clear line.
  const meanBin = total / bins;
  if (peakVal < meanBin * 4) return null;
  // Reject if peak is essentially zero — already straight.
  if (Math.abs(peakAngle) < 0.15) return 0;
  return Math.max(-15, Math.min(15, peakAngle));
}
