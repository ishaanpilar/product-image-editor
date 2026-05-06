import { Adjustments, ImageJob, StraightenState } from "../types";
import { fetchCutout } from "./cutout";
import { decodeFile } from "./decode";
import { applyTextureAndComposite } from "./textureLayer";
import { bboxFromMatte } from "./shadow";
import { chooseSquareSide } from "./squarePad";
import { rotateBitmap } from "./straighten";
import { refineMatte } from "./matteRefine";

export interface PipelineCallbacks {
  onStatus?: (status: ImageJob["status"]) => void;
}

// runFullPipeline does the EXPENSIVE work: decode, rotate, cutout, refine matte,
// texture-recovery. It does NOT composite the final square — that's done in
// `composeFinal` (cheap, run live on slider changes).
export interface PipelineResult {
  baseProductCanvas: OffscreenCanvas;  // RGBA: product on transparent
  matte: ImageData;                    // refined alpha
  bbox: { x: number; y: number; w: number; h: number };
  squareSide: number;
  width: number;
  height: number;
}

export async function runFullPipeline(
  file: File,
  adj: Adjustments,
  straighten: StraightenState,
  matteEdgeStrength: number,
  cb: PipelineCallbacks = {}
): Promise<PipelineResult> {
  cb.onStatus?.("decoding");
  const { bitmap } = await decodeFile(file);

  cb.onStatus?.("straightening");
  const straightenedCanvas = rotateBitmap(bitmap, straighten.angleDeg, "#808080");

  cb.onStatus?.("cutout");
  const rawMatte = await fetchCutout(straightenedCanvas);
  const matte = refineMatte(rawMatte, matteEdgeStrength);
  const straightenedBitmap = await createImageBitmap(straightenedCanvas);

  cb.onStatus?.("compositing");
  const baseProductCanvas = applyTextureAndComposite({
    original: straightenedBitmap,
    cleaned: straightenedCanvas,
    matte,
    amountPercent: adj.textureAmount,
    radiusPx: adj.textureRadius,
  });

  const bbox = bboxFromMatte(matte);
  const squareSide = chooseSquareSide(
    straightenedCanvas.width,
    straightenedCanvas.height,
    bbox,
    adj.marginPercent
  );

  return {
    baseProductCanvas,
    matte,
    bbox,
    squareSide,
    width: straightenedCanvas.width,
    height: straightenedCanvas.height,
  };
}
