// Fast separable box-blur approximation of Gaussian (3 passes ≈ Gaussian).
// Operates on a single 8-bit channel buffer (Uint8ClampedArray length = w*h).

export function boxBlur1ch(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  radius: number,
  passes = 3
): Uint8ClampedArray {
  let buf = src;
  let tmp = new Uint8ClampedArray(src.length);
  for (let p = 0; p < passes; p++) {
    horizontalBlur(buf, tmp, w, h, radius);
    verticalBlur(tmp, buf, w, h, radius);
  }
  return buf;
}

function horizontalBlur(src: Uint8ClampedArray, dst: Uint8ClampedArray, w: number, h: number, r: number) {
  const win = r * 2 + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let i = -r; i <= r; i++) {
      const x = clamp(i, 0, w - 1);
      sum += src[row + x];
    }
    for (let x = 0; x < w; x++) {
      dst[row + x] = sum / win;
      const xOut = clamp(x - r, 0, w - 1);
      const xIn  = clamp(x + r + 1, 0, w - 1);
      sum += src[row + xIn] - src[row + xOut];
    }
  }
}

function verticalBlur(src: Uint8ClampedArray, dst: Uint8ClampedArray, w: number, h: number, r: number) {
  const win = r * 2 + 1;
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let i = -r; i <= r; i++) {
      const y = clamp(i, 0, h - 1);
      sum += src[y * w + x];
    }
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum / win;
      const yOut = clamp(y - r, 0, h - 1);
      const yIn  = clamp(y + r + 1, 0, h - 1);
      sum += src[yIn * w + x] - src[yOut * w + x];
    }
  }
}

function clamp(v: number, lo: number, hi: number) { return v < lo ? lo : v > hi ? hi : v; }
