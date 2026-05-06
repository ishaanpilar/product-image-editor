// Post-process color grading applied to the cutout product pixels only.
// Fast single-pass over the pixel array; safe to call at both preview and
// full-export resolution.
//
// When autoCorrect is on we analyse the product pixels first (one scan) to
// derive exposure and vibrance corrections automatically, then apply them.

import { PostProcess } from "../types";
import { makeOffscreen } from "./decode";

export function applyPostGrade(
  productCanvas: OffscreenCanvas,
  matte: ImageData,
  pp: PostProcess
): OffscreenCanvas {
  if (isIdentity(pp)) return productCanvas;

  const w = productCanvas.width;
  const h = productCanvas.height;
  const ctx = productCanvas.getContext("2d", { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const md = matte.data;

  // --- temperature gain ---
  const refTempK = 6500;
  let rGain = 1, bGain = 1;
  if (pp.temperatureK !== 0) {
    const k = (pp.temperatureK - refTempK) / 6500;
    rGain = Math.max(0.5, 1 - k * 0.4);
    bGain = Math.max(0.5, 1 + k * 0.4);
  }

  // --- auto correction analysis ---
  let expGain = 1;
  let vibFactor = 0;
  let hiAmt = 0;
  let shAmt = 0;

  if (pp.autoCorrect) {
    let sumLum = 0, sumSat = 0, pixCount = 0;
    for (let i = 0, j = 0; i < d.length; i += 4, j++) {
      if (md[i + 3] < 8) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      sumLum += lum;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      sumSat += max === 0 ? 0 : (max - min) / max;
      pixCount++;
    }

    if (pixCount > 0) {
      const avgLum = sumLum / pixCount;           // 0..255
      const avgSat = sumSat / pixCount;           // 0..1

      // Target: 42% luminance (128 * 0.42 ≈ 107) — bright, clean product tone.
      const TARGET_LUM = 107;
      const lumRatio = avgLum / TARGET_LUM;       // >1 = too bright, <1 = too dark

      // Exposure: nudge within ±1.2 EV to meet target. Dampen large corrections.
      const rawEV = -Math.log2(lumRatio);         // EV needed
      const clampedEV = Math.max(-1.2, Math.min(1.2, rawEV * 0.75)); // 75% of what's needed
      expGain = Math.pow(2, clampedEV);

      // Highlights/shadows tonal balance on top of the exposure shift.
      if (lumRatio > 1.3) {
        // Overexposed: pull highlights down gently.
        hiAmt = Math.min(0.6, (lumRatio - 1.3) * 0.8);
      } else if (lumRatio < 0.75) {
        // Underexposed: lift shadows gently.
        shAmt = Math.min(0.6, (0.75 - lumRatio) * 0.8);
      }

      // Vibrance: boost if colours are dull (avgSat < 0.25), leave vivid shots alone.
      if (avgSat < 0.25) {
        vibFactor = Math.min(0.5, (0.25 - avgSat) * 2.0);
      }
    }
  }

  // --- pixel loop ---
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    const a = md[i + 3];
    if (a < 8) continue;

    let r = d[i]     * rGain * expGain;
    let g = d[i + 1] *         expGain;
    let b = d[i + 2] * bGain * expGain;

    if (hiAmt !== 0 || shAmt !== 0) {
      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      const hiMask = smoothstep(0.5, 1.0, lum);
      const shMask = 1 - smoothstep(0.0, 0.5, lum);
      const adj = (-hiAmt * 0.6 * hiMask + shAmt * 0.6 * shMask) * 255;
      r += adj; g += adj; b += adj;
    }

    if (vibFactor !== 0) {
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      const v = vibFactor * (1 - sat) * 1.5;
      r = lum + (r - lum) * (1 + v);
      g = lum + (g - lum) * (1 + v);
      b = lum + (b - lum) * (1 + v);
    }

    d[i]     = clamp255(r);
    d[i + 1] = clamp255(g);
    d[i + 2] = clamp255(b);
  }

  const out = makeOffscreen(w, h);
  out.getContext("2d")!.putImageData(img, 0, 0);
  return out;
}

function isIdentity(pp: PostProcess): boolean {
  return !pp.autoCorrect && pp.temperatureK === 0;
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function clamp255(v: number) { return v < 0 ? 0 : v > 255 ? 255 : v | 0; }
