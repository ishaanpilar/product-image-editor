// Crisp the alpha matte using smoothstep remapping. Photoroom returns a 2-3 px
// anti-aliased ramp at edges; this compresses it toward 1 px while keeping
// anti-aliasing intact (avoids jaggies).
//
// strength = 0   → no change
// strength = 100 → smoothstep(0.45, 0.55) — near-binary
// strength = 35  → smoothstep(0.34, 0.66) — default medium

export function refineMatte(matte: ImageData, strength: number): ImageData {
  if (strength <= 0) return matte;
  const s = Math.max(0, Math.min(100, strength)) / 100;
  // Map strength to a smoothstep window. At s=1 → window=±0.05; at s=0 → ±0.5.
  const half = 0.5 - 0.45 * s;
  const lo = 0.5 - half;
  const hi = 0.5 + half;

  const out = new ImageData(matte.width, matte.height);
  out.data.set(matte.data);
  const d = out.data;
  for (let i = 3; i < d.length; i += 4) {
    const a = d[i] / 255;
    if (a <= lo) { d[i] = 0; continue; }
    if (a >= hi) { d[i] = 255; continue; }
    const t = (a - lo) / (hi - lo);
    const v = t * t * (3 - 2 * t); // smoothstep
    d[i] = Math.round(v * 255);
  }
  return out;
}
