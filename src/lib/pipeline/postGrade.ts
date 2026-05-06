// Post-process color grading applied to the cutout product pixels only.
// Designed to run live in the browser at preview resolution (fast) and at full
// resolution at export time. All operations are single-pass over the pixel array.
//
// All defaults are identity. With every slider at 0 this is a pass-through.

import { PostProcess } from "../types";
import { boxBlur1ch } from "./blur";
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

  // Pre-compute per-channel gains once.
  const expGain = Math.pow(2, pp.exposureEV);
  const refTempK = 6500;
  let rGain = 1, bGain = 1;
  if (pp.temperatureK !== 0) {
    const k = (pp.temperatureK - refTempK) / 6500;
    rGain = Math.max(0.5, 1 - k * 0.4);
    bGain = Math.max(0.5, 1 + k * 0.4);
  }
  const gGain = 1 + (pp.tint / 100) * 0.15;
  const satFactor = 1 + pp.saturation / 100;     // -1..+1 → 0..2
  const vibFactor = pp.vibrance / 100;           // -1..+1
  const hiAmt = pp.highlights / 100;             // negative pulls down highlights
  const shAmt = pp.shadows / 100;                // positive lifts shadows

  // Clarity: apply a high-pass of luminance, scaled.
  let clarityHP: Float32Array | null = null;
  if (pp.clarity !== 0) {
    const lum = new Uint8ClampedArray(w * h);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) {
      lum[j] = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0;
    }
    const blurred = boxBlur1ch(new Uint8ClampedArray(lum), w, h, Math.max(8, Math.round(Math.min(w, h) * 0.01)));
    clarityHP = new Float32Array(w * h);
    const k = pp.clarity / 100; // -1..+1
    for (let j = 0; j < lum.length; j++) {
      clarityHP[j] = (lum[j] - blurred[j]) * k;
    }
  }

  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    const a = md[i + 3];
    if (a < 8) continue;

    let r = d[i] * rGain * expGain;
    let g = d[i + 1] * gGain * expGain;
    let b = d[i + 2] * bGain * expGain;

    // Highlights / shadows on luminance, mask shapes by current lum.
    if (hiAmt !== 0 || shAmt !== 0) {
      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      // Smooth top/bottom masks.
      const hiMask = smoothstep(0.5, 1, lum);     // 0 below mid, 1 at white
      const shMask = 1 - smoothstep(0, 0.5, lum); // 1 at black, 0 at mid
      const adj = (hiAmt * -0.6 * hiMask + shAmt * 0.6 * shMask) * 255;
      r += adj; g += adj; b += adj;
    }

    if (clarityHP) {
      const hp = clarityHP[j];
      r += hp; g += hp; b += hp;
    }

    if (vibFactor !== 0 || satFactor !== 1) {
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      // Vibrance: boost low-saturation pixels first.
      if (vibFactor !== 0) {
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const sat = max === 0 ? 0 : (max - min) / max;
        const v = vibFactor * (1 - sat) * 1.5;
        r = lum + (r - lum) * (1 + v);
        g = lum + (g - lum) * (1 + v);
        b = lum + (b - lum) * (1 + v);
      }
      if (satFactor !== 1) {
        r = lum + (r - lum) * satFactor;
        g = lum + (g - lum) * satFactor;
        b = lum + (b - lum) * satFactor;
      }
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
  return (
    pp.exposureEV === 0 &&
    pp.highlights === 0 &&
    pp.shadows === 0 &&
    pp.temperatureK === 0 &&
    pp.tint === 0 &&
    pp.vibrance === 0 &&
    pp.saturation === 0 &&
    pp.clarity === 0
  );
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function clamp255(v: number) { return v < 0 ? 0 : v > 255 ? 255 : v | 0; }
