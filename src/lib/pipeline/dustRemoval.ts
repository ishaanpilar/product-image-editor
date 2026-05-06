import { makeOffscreen } from "./decode";

// Conservative auto dust-spot removal: detect tiny dark blobs strictly inside the
// product matte, then patch each with the median of a 7x7 ring around it.
// Defaults are tuned to skip anything that could be real product detail.

export function autoDustRemoval(
  productCanvas: OffscreenCanvas,
  matte: ImageData,
  opts: { maxBlobAreaRatio?: number; darknessThresh?: number } = {}
): OffscreenCanvas {
  const maxBlobAreaRatio = opts.maxBlobAreaRatio ?? 0.00005; // 0.005%
  const darknessThresh = opts.darknessThresh ?? 35; // delta below local mean

  const w = productCanvas.width;
  const h = productCanvas.height;
  const ctx = productCanvas.getContext("2d", { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const N = w * h;
  const lum = new Uint8ClampedArray(N);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    lum[j] = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0;
  }

  // Build inside-mask (matte alpha > 200, eroded by 4 px).
  const inside = new Uint8Array(N);
  for (let i = 0, j = 0; i < matte.data.length; i += 4, j++) {
    inside[j] = matte.data[i + 3] > 200 ? 1 : 0;
  }
  const inEroded = erode(inside, w, h, 4);

  // Find dark spots: pixel < (mean of 9x9 neighborhood) - threshold.
  const dark = new Uint8Array(N);
  const R = 4;
  for (let y = R; y < h - R; y++) {
    for (let x = R; x < w - R; x++) {
      const j = y * w + x;
      if (!inEroded[j]) continue;
      let sum = 0, count = 0;
      for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          sum += lum[(y + dy) * w + (x + dx)];
          count++;
        }
      }
      const mean = sum / count;
      if (lum[j] < mean - darknessThresh) dark[j] = 1;
    }
  }

  // Connected components (small only).
  const visited = new Uint8Array(N);
  const maxArea = Math.max(8, Math.floor(N * maxBlobAreaRatio));
  const stack: number[] = [];
  const blobs: number[][] = [];

  for (let j = 0; j < N; j++) {
    if (!dark[j] || visited[j]) continue;
    stack.length = 0;
    stack.push(j);
    const blob: number[] = [];
    while (stack.length) {
      const k = stack.pop()!;
      if (visited[k] || !dark[k]) continue;
      visited[k] = 1;
      blob.push(k);
      if (blob.length > maxArea) break;
      const x = k % w, y = (k / w) | 0;
      if (x > 0)     stack.push(k - 1);
      if (x < w - 1) stack.push(k + 1);
      if (y > 0)     stack.push(k - w);
      if (y < h - 1) stack.push(k + w);
    }
    if (blob.length > 0 && blob.length <= maxArea) blobs.push(blob);
  }

  // Patch each small blob.
  for (const blob of blobs) {
    // Bounding box of blob.
    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (const k of blob) {
      const x = k % w, y = (k / w) | 0;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    const padR = 4;
    const sx = Math.max(0, minX - padR);
    const sy = Math.max(0, minY - padR);
    const ex = Math.min(w - 1, maxX + padR);
    const ey = Math.min(h - 1, maxY + padR);

    // Median of ring (excluding blob itself).
    const ringR: number[] = [], ringG: number[] = [], ringB: number[] = [];
    const blobSet = new Set(blob);
    for (let y = sy; y <= ey; y++) {
      for (let x = sx; x <= ex; x++) {
        const k = y * w + x;
        if (blobSet.has(k)) continue;
        const i = k * 4;
        ringR.push(d[i]); ringG.push(d[i + 1]); ringB.push(d[i + 2]);
      }
    }
    if (ringR.length < 4) continue;
    const mr = median(ringR), mg = median(ringG), mb = median(ringB);
    for (const k of blob) {
      const i = k * 4;
      d[i] = mr; d[i + 1] = mg; d[i + 2] = mb;
    }
  }

  const out = makeOffscreen(w, h);
  out.getContext("2d")!.putImageData(img, 0, 0);
  return out;
}

function median(arr: number[]): number {
  arr.sort((a, b) => a - b);
  return arr[arr.length >> 1];
}

function erode(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let allIn = 1;
      for (let dy = -r; dy <= r && allIn; dy++) {
        for (let dx = -r; dx <= r && allIn; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) { allIn = 0; break; }
          if (!mask[ny * w + nx]) { allIn = 0; break; }
        }
      }
      out[y * w + x] = allIn;
    }
  }
  return out;
}
