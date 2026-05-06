// Calls the server proxy (/api/cutout) which forwards to Photoroom.
// Returns the matte (alpha channel) as ImageData at full input resolution.
//
// Format strategy: PNG when small enough (best edge fidelity → sharper matte),
// fall back to JPEG-98 only when PNG would exceed Photoroom's 30MB cap or our
// 25MP pixel budget. JPEG-95 was softening fine edges; JPEG-98 is visually
// indistinguishable from PNG on photographic content but ~2x smaller.

const PHOTOROOM_MAX_PIXELS = 24_000_000; // 24MP safety margin under their 25MP cap
const PHOTOROOM_MAX_BYTES = 28 * 1024 * 1024; // 28MB safety margin under their 30MB cap
const JPEG_FALLBACK_QUALITY = 0.98;

export async function fetchCutout(canvas: OffscreenCanvas): Promise<ImageData> {
  const nativeW = canvas.width;
  const nativeH = canvas.height;
  const totalPixels = nativeW * nativeH;

  // Step 1: downsample only if pixel count exceeds the cap.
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

  // Step 2: try PNG first (best edge fidelity); fall back to JPEG-98 if too big.
  let blob = await uploadCanvas.convertToBlob({ type: "image/png" });
  let filename = "input.png";
  if (blob.size > PHOTOROOM_MAX_BYTES) {
    blob = await uploadCanvas.convertToBlob({
      type: "image/jpeg",
      quality: JPEG_FALLBACK_QUALITY,
    });
    filename = "input.jpg";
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
