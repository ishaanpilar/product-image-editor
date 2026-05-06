// Cheap re-composite that runs every slider change. Takes the expensive
// pipeline outputs (baseProductCanvas + matte) and produces the final square
// canvas with current post-grade and composition settings applied.

import { Adjustments, PostProcess } from "../types";
import { autoDustRemoval } from "./dustRemoval";
import { applyPostGrade } from "./postGrade";
import { compositeOnSquare } from "./shadow";

export interface ComposeInput {
  baseProductCanvas: OffscreenCanvas;
  matte: ImageData;
  bbox: { x: number; y: number; w: number; h: number };
  squareSide: number;
  adj: Adjustments;
  pp: PostProcess;
}

export function composeFinal({
  baseProductCanvas,
  matte,
  bbox,
  squareSide,
  adj,
  pp,
}: ComposeInput): OffscreenCanvas {
  let product = baseProductCanvas;
  if (adj.autoDust) product = autoDustRemoval(product, matte);
  product = applyPostGrade(product, matte, pp);
  return compositeOnSquare({
    product,
    matte,
    shadowOpacity: adj.shadowOpacity,
    squareSide,
    bbox,
    marginPercent: adj.marginPercent,
  });
}
