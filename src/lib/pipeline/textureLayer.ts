import { boxBlur1ch } from "./blur";
import { makeOffscreen } from "./decode";

// Texture-recovery: high-pass(ORIGINAL) added back into CLEANED, masked by MATTE.
// result_rgb = cleaned + amount * (original - blur(original))
// final_rgba = (result_rgb, matte_alpha)
//
// Done channel-wise on Uint8ClampedArrays. For a 24MP image this completes in
// 1-3 seconds on a modern laptop and stays cache-friendly.

export interface TextureLayerInput {
  original: ImageBitmap;
  cleaned: OffscreenCanvas;
  matte: ImageData;       // RGBA, only A channel used
  amountPercent: number;  // 0..200
  radiusPx: number;       // 0.5..8
}

export function applyTextureAndComposite({
  original,
  cleaned,
  matte,
  amountPercent,
  radiusPx,
}: TextureLayerInput): OffscreenCanvas {
  const w = cleaned.width;
  const h = cleaned.height;

  // Read original pixels.
  const origCanvas = makeOffscreen(w, h);
  origCanvas.getContext("2d")!.drawImage(original, 0, 0, w, h);
  const origImg = origCanvas.getContext("2d")!.getImageData(0, 0, w, h);

  // Read cleaned pixels.
  const cleanedImg = cleaned.getContext("2d")!.getImageData(0, 0, w, h);

  // Split original into per-channel arrays for blur.
  const N = w * h;
  const oR = new Uint8ClampedArray(N);
  const oG = new Uint8ClampedArray(N);
  const oB = new Uint8ClampedArray(N);
  for (let i = 0, j = 0; i < origImg.data.length; i += 4, j++) {
    oR[j] = origImg.data[i];
    oG[j] = origImg.data[i + 1];
    oB[j] = origImg.data[i + 2];
  }

  const radius = Math.max(1, Math.round(radiusPx));
  const bR = boxBlur1ch(new Uint8ClampedArray(oR), w, h, radius);
  const bG = boxBlur1ch(new Uint8ClampedArray(oG), w, h, radius);
  const bB = boxBlur1ch(new Uint8ClampedArray(oB), w, h, radius);

  const amt = amountPercent / 100;
  const out = new ImageData(w, h);
  const od = out.data;
  const cd = cleanedImg.data;
  const md = matte.data;

  for (let i = 0, j = 0; i < od.length; i += 4, j++) {
    const hpR = oR[j] - bR[j];
    const hpG = oG[j] - bG[j];
    const hpB = oB[j] - bB[j];
    od[i]     = clamp255(cd[i]     + amt * hpR);
    od[i + 1] = clamp255(cd[i + 1] + amt * hpG);
    od[i + 2] = clamp255(cd[i + 2] + amt * hpB);
    od[i + 3] = md[i + 3]; // alpha from matte
  }

  const result = makeOffscreen(w, h);
  result.getContext("2d")!.putImageData(out, 0, 0);
  return result;
}

function clamp255(v: number) { return v < 0 ? 0 : v > 255 ? 255 : v | 0; }
