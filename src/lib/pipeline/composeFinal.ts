// Cheap re-composite that runs every slider change. Takes the expensive
// pipeline outputs (baseProductCanvas + matte) and produces the final square
// canvas with current post-grade and composition settings applied.

import { Adjustments, PostProcess } from "../types";
import { autoDustRemoval } from "./dustRemoval";
import { applyPostGrade } from "./postGrade";
import { compositeOnSquare, compositeOnSquareTransparent } from "./shadow";

export interface ComposeInput {
  baseProductCanvas: OffscreenCanvas;
  matte: ImageData;
  bbox: { x: number; y: number; w: number; h: number };
  squareSide: number;
  adj: Adjustments;
  pp: PostProcess;
}

// Internal: run dust + grade and return the graded product canvas (pre-square).
function gradedProduct(input: ComposeInput): OffscreenCanvas {
  let product = input.baseProductCanvas;
  if (input.adj.autoDust) product = autoDustRemoval(product, input.matte);
  product = applyPostGrade(product, input.matte, input.pp);
  return product;
}

// White-background, opaque RGB output. Used for previews and PNG-white / JPEG.
export function composeFinal(input: ComposeInput): OffscreenCanvas {
  const product = gradedProduct(input);
  return compositeOnSquare({
    product,
    matte: input.matte,
    shadowOpacity: input.adj.shadowOpacity,
    squareSide: input.squareSide,
    bbox: input.bbox,
    marginPercent: input.adj.marginPercent,
  });
}

// Transparent-background RGBA output. Used for PNG-transparent exports.
export function composeFinalTransparent(input: ComposeInput): OffscreenCanvas {
  const product = gradedProduct(input);
  return compositeOnSquareTransparent({
    product,
    matte: input.matte,
    squareSide: input.squareSide,
    bbox: input.bbox,
    marginPercent: input.adj.marginPercent,
  });
}
