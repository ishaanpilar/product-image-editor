// Calls the server proxy (/api/cutout) which forwards to Photoroom.
// Returns the matte (alpha channel) as ImageData at full input resolution.
//
// Two upload modes, chosen automatically:
// - Vercel:   smart JPEG compression to ≤4MB (Vercel's serverless body cap).
// - Local/self-hosted: full PNG, no cap — best edge fidelity. Falls through
//   to JPEG-98 only if Photoroom's own 30MB / 25MP limits would be exceeded.
//
// The flag NEXT_PUBLIC_IS_VERCEL is set at build time from process.env.VERCEL
// in next.config.ts. On Vercel it's "1", locally it's "".

const ON_VERCEL = process.env.NEXT_PUBLIC_IS_VERCEL === "1";

// Vercel mode
const VERCEL_TARGET_BYTES = 4 * 1024 * 1024;
const VERCEL_MAX_PIXELS = 16_000_000;
const VERCEL_MIN_QUALITY = 0.75;
const VERCEL_MAX_QUALITY = 0.92;

// Unrestricted mode (local dev, self-hosted)
const PHOTOROOM_MAX_PIXELS = 24_000_000;     // 24MP under their 25MP cap
const PHOTOROOM_MAX_BYTES = 28 * 1024 * 1024; // 28MB under their 30MB cap
const PHOTOROOM_JPEG_FALLBACK = 0.98;

export async function fetchCutout(canvas: OffscreenCanvas): Promise<ImageData> {
  const nativeW = canvas.width;
  const nativeH = canvas.height;

  const { blob, filename } = ON_VERCEL
    ? await prepareForVercel(canvas)
    : await prepareForLocal(canvas);

  const fd = new FormData();
  fd.append("image_file", blob, filename);

  const res = await fetch("/api/cutout", { method: "POST", body: fd });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Cutout API failed (${res.status}): ${text || res.statusText}`);
  }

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

// --- Vercel: smart compression to fit 4MB serverless body cap ---
async function prepareForVercel(
  canvas: OffscreenCanvas
): Promise<{ blob: Blob; filename: string }> {
  let upload = await capPixels(canvas, VERCEL_MAX_PIXELS);

  // Calibration encode at max quality, then derive the right quality in one shot.
  let blob = await encodeJpeg(upload, VERCEL_MAX_QUALITY);

  if (blob.size > VERCEL_TARGET_BYTES) {
    const ratio = VERCEL_TARGET_BYTES / blob.size;
    const targetQ = clamp(
      VERCEL_MAX_QUALITY * Math.pow(ratio, 0.7),
      VERCEL_MIN_QUALITY,
      VERCEL_MAX_QUALITY
    );
    blob = await encodeJpeg(upload, targetQ);

    while (blob.size > VERCEL_TARGET_BYTES) {
      const shrink = Math.sqrt(VERCEL_TARGET_BYTES / blob.size) * 0.95;
      const w = Math.max(512, Math.floor(upload.width * shrink));
      const h = Math.max(512, Math.floor(upload.height * shrink));
      if (w === upload.width && h === upload.height) break;
      upload = await resize(upload, w, h);
      blob = await encodeJpeg(upload, VERCEL_MIN_QUALITY);
    }
  }

  return { blob, filename: "input.jpg" };
}

// --- Local/self-hosted: full quality, only respect Photoroom's own limits ---
async function prepareForLocal(
  canvas: OffscreenCanvas
): Promise<{ blob: Blob; filename: string }> {
  const upload = await capPixels(canvas, PHOTOROOM_MAX_PIXELS);

  // PNG first for best edge fidelity.
  let blob = await upload.convertToBlob({ type: "image/png" });
  if (blob.size <= PHOTOROOM_MAX_BYTES) {
    return { blob, filename: "input.png" };
  }

  // PNG too big for Photoroom (rare — only on huge clean images).
  // Fall back to JPEG-98, visually indistinguishable from PNG on photos.
  blob = await encodeJpeg(upload, PHOTOROOM_JPEG_FALLBACK);
  return { blob, filename: "input.jpg" };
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
