import { ExportFormat } from "../types";

// Encode an OffscreenCanvas to the requested format. Browser's native encoders
// embed sRGB by default and PNG is lossless; JPEG quality is user-controlled.

export interface EncodeOptions {
  format: ExportFormat;
  jpegQuality?: number; // 1..100
}

export async function encodeCanvas(
  canvas: OffscreenCanvas,
  opts: EncodeOptions
): Promise<Blob> {
  if (opts.format === "jpeg") {
    const q = clamp01((opts.jpegQuality ?? 92) / 100);
    return canvas.convertToBlob({ type: "image/jpeg", quality: q });
  }
  // png-white and png-transparent both encode the canvas as PNG; the
  // distinction is in the COMPOSITOR that produced the canvas, not here.
  return canvas.convertToBlob({ type: "image/png" });
}

export function extensionFor(format: ExportFormat): "png" | "jpg" {
  return format === "jpeg" ? "jpg" : "png";
}

export function formatTokenFor(format: ExportFormat): "png" | "jpeg" {
  return format === "jpeg" ? "jpeg" : "png";
}

function clamp01(v: number) { return v < 0 ? 0 : v > 1 ? 1 : v; }
