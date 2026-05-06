// Encode an OffscreenCanvas to a PNG blob. Browser's native PNG encoder is
// lossless and embeds sRGB by default for RGB-on-white outputs.

export async function canvasToPng(canvas: OffscreenCanvas): Promise<Blob> {
  return canvas.convertToBlob({ type: "image/png" });
}
