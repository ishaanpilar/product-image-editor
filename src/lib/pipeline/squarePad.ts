// Decide the side length of the square canvas. Goal: never downscale the source —
// the square side is the larger of bbox dimensions, expanded by margin, but never
// smaller than the input's max dimension so we keep full resolution.

export function chooseSquareSide(
  imageW: number,
  imageH: number,
  bbox: { w: number; h: number },
  marginPercent: number
): number {
  const margin = marginPercent / 100;
  const longest = Math.max(bbox.w, bbox.h);
  const sideFromBbox = longest / Math.max(0.01, 1 - margin * 2);
  // Don't shrink below the source's longest edge — keeps native pixel ceiling.
  return Math.ceil(Math.max(sideFromBbox, imageW, imageH));
}
