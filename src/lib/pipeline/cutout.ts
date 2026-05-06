// Calls the server proxy (/api/cutout) which forwards to Photoroom.
// Returns the matte (alpha channel) as ImageData at full input resolution.
//
// Upload strategy: client-side smart compression. Vercel serverless functions
// cap request bodies at 4.5MB; we target ≤4MB to leave headroom for multipart
// overhead. Photoroom needs decent quality on the matte edges, so we prefer
// keeping resolution and lowering JPEG quality first, only resizing when we
// can't hit the byte budget at quality ≥ 0.75.

const TARGET_BYTES = 4 * 1024 * 1024; // 4MB hard ceiling we send to /api/cutout
const MIN_QUALITY = 0.75;             // below this, edges get noisy → shrink instead
const MAX_QUALITY = 0.92;             // above this, no visual gain on JPEG photos
const MAX_PIXELS = 16_000_000;        // initial cap (16MP) — Photoroom's own cap is 25MP

export async function fetchCutout(canvas: OffscreenCanvas): Promise<ImageData> {
  const nativeW = canvas.width;
  const nativeH = canvas.height;

  // Step 1: cap pixel count up-front. Most photos won't trip this.
  let uploadCanvas = await capPixels(canvas, MAX_PIXELS);

  // Step 2: estimate the right JPEG quality from a single calibration encode.
  // We encode at MAX_QUALITY, measure bytes/pixel, then either accept, drop
  // quality, or resize until we're under TARGET_BYTES.
  let blob = await encodeJpeg(uploadCanvas, MAX_QUALITY);

  if (blob.size > TARGET_BYTES) {
    // Calibrated guess: how much do we need to shrink the byte budget?
    // JPEG size scales roughly linearly with quality at q ≥ 0.6, and with
    // pixel count. Start by lowering quality.
    const ratio = TARGET_BYTES / blob.size;
    const targetQuality = clamp(MAX_QUALITY * Math.pow(ratio, 0.7), MIN_QUALITY, MAX_QUALITY);
    blob = await encodeJpeg(uploadCanvas, targetQuality);

    // Still too big? Shrink dimensions while holding MIN_QUALITY.
    while (blob.size > TARGET_BYTES) {
      const shrink = Math.sqrt(TARGET_BYTES / blob.size) * 0.95; // 5% safety margin
      const w = Math.max(512, Math.floor(uploadCanvas.width * shrink));
      const h = Math.max(512, Math.floor(uploadCanvas.height * shrink));
      if (w === uploadCanvas.width && h === uploadCanvas.height) break;
      uploadCanvas = await resize(uploadCanvas, w, h);
      blob = await encodeJpeg(uploadCanvas, MIN_QUALITY);
    }
  }

  // Step 3: send to our proxy.
  const fd = new FormData();
  fd.append("image_file", blob, "input.jpg");

  const res = await fetch("/api/cutout", { method: "POST", body: fd });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Cutout API failed (${res.status}): ${text || res.statusText}`);
  }

  // Step 4: decode matte and scale back to native resolution if needed.
  const cutBlob = await res.blob();
  const bitmap = await createImageBitmap(cutBlob, {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
  if (bitmap.width !== nativeW || bitmap.height !== nativeH) {
    const scaled = new OffscreenCanvas(nativeW, nativeH);
    const sctx = scaled.getContext("2d", { willReadFrequently: true })!;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(bitmap, 0, 0, nativeW, nativeH);
    return sctx.getImageData(0, 0, nativeW, nativeH);
  }
  const tmp = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = tmp.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
}

async function capPixels(src: OffscreenCanvas, max: number): Promise<OffscreenCanvas> {
  const total = src.width * src.height;
  if (total <= max) return src;
  const scale = Math.sqrt(max / total);
  return resize(src, Math.floor(src.width * scale), Math.floor(src.height * scale));
}

async function resize(src: OffscreenCanvas, w: number, h: number): Promise<OffscreenCanvas> {
  const out = new OffscreenCanvas(w, h);
  const ctx = out.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, w, h);
  return out;
}

function encodeJpeg(c: OffscreenCanvas, quality: number): Promise<Blob> {
  return c.convertToBlob({ type: "image/jpeg", quality });
}

function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}
