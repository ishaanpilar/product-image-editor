export interface DecodedImage {
  bitmap: ImageBitmap;
  width: number;
  height: number;
}

export async function decodeFile(file: File): Promise<DecodedImage> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  return { bitmap, width: bitmap.width, height: bitmap.height };
}

export function makeOffscreen(w: number, h: number): OffscreenCanvas {
  return new OffscreenCanvas(w, h);
}

export function bitmapToCanvas(bitmap: ImageBitmap): OffscreenCanvas {
  const c = makeOffscreen(bitmap.width, bitmap.height);
  const ctx = c.getContext("2d", { willReadFrequently: false })!;
  ctx.drawImage(bitmap, 0, 0);
  return c;
}
