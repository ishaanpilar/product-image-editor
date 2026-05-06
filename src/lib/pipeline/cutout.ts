// Calls the server proxy (/api/cutout) which forwards to Photoroom.
// Returns the matte (alpha channel) as ImageData at full input resolution.
//
// Format strategy: PNG when small enough (best edge fidelity → sharper matte),
// fall back to JPEG-98 only when PNG would exceed Photoroom's 30MB cap or our
// 25MP pixel budget. JPEG-95 was softening fine edges; JPEG-98 is visually
// indistinguishable from PNG on photographic content but ~2x smaller.

// Vercel serverless functions cap request bodies at 4.5MB on Hobby plan.
// Stay safely under that — Photoroom's own caps (25MP / 30MB) are looser
// but irrelevant since our proxy is the bottleneck.
const VERCEL_BODY_LIMIT = 4 * 1024 * 1024; // 4MB ceiling, leaves headroom for multipart overhead
const PHOTOROOM_MAX_PIXELS = 12_000_000;   // 12MP — produces ~3MB JPEG-92 typically
const JPEG_QUALITY_HIGH = 0.92;
const JPEG_QUALITY_FALLBACK = 0.82;

export async function fetchCutout(canvas: OffscreenCanvas): Promise<ImageData> {
  const nativeW = canvas.width;
  const nativeH = canvas.height;
  const totalPixels = nativeW * nativeH;

  // Step 1: downsample if pixel count exceeds our cap.
  let uploadCanvas: OffscreenCanvas = canvas;
  if (totalPixels > PHOTOROOM_MAX_PIXELS) {
    const scale = Math.sqrt(PHOTOROOM_MAX_PIXELS / totalPixels);
    const w = Math.floor(nativeW * scale);
    const h = Math.floor(nativeH * scale);
    uploadCanvas = new OffscreenCanvas(w, h);
    const ctx = uploadCanvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(canvas, 0, 0, w, h);
  }

  // Step 2: encode JPEG (PNG would routinely exceed the 4.5MB Vercel cap).
  // Try high quality first, drop quality if still too big, then resize as last resort.
  const filename = "input.jpg";
  let blob = await uploadCanvas.convertToBlob({
    type: "image/jpeg",
    quality: JPEG_QUALITY_HIGH,
  });

  if (blob.size > VERCEL_BODY_LIMIT) {
    blob = await uploadCanvas.convertToBlob({
      type: "image/jpeg",
      quality: JPEG_QUALITY_FALLBACK,
    });
  }

  // If still too big, resize down progressively until it fits.
  let attempt = 0;
  while (blob.size > VERCEL_BODY_LIMIT && attempt < 4) {
    attempt++;
    const shrink = 0.8;
    const w = Math.floor(uploadCanvas.width * shrink);
    const h = Math.floor(uploadCanvas.height * shrink);
    const next = new OffscreenCanvas(w, h);
    const ctx = next.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(uploadCanvas, 0, 0, w, h);
    uploadCanvas = next;
    blob = await uploadCanvas.convertToBlob({
      type: "image/jpeg",
      quality: JPEG_QUALITY_FALLBACK,
    });
  }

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
  // Scale the matte back to native resolution if we downsampled the upload, or
  // if Photoroom returned a different size for any reason. Bilinear is fine for
  // an alpha matte — anti-aliased edges expand naturally.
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
