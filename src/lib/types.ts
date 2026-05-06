export type JobStatus =
  | "queued"
  | "decoding"
  | "straightening"
  | "cutout"
  | "compositing"
  | "exporting"
  | "done"
  | "error";

// Per-image straighten state. Stored on the job, not the global adjustments,
// because every shot needs its own angle.
export interface StraightenState {
  angleDeg: number;            // -15..+15
  suggestedAngleDeg?: number;  // from auto-detect, informational only
}

export const defaultStraighten: StraightenState = {
  angleDeg: 0,
};

// Per-image post-process color grading. All defaults identity.
// Applied live to the cutout result in the editor canvas before export.
export interface PostProcess {
  autoCorrect: boolean;   // when true, exposure/vibrance computed from pixel stats
  temperatureK: number;   // 0 = identity, else 4500..7500
  matteEdge: number;      // 0 = no refine, 100 = strong smoothstep crispening
}

export const defaultPostProcess: PostProcess = {
  autoCorrect: false,
  temperatureK: 0,
  matteEdge: 35,
};

// GLOBAL pipeline settings (shared by all jobs). Per-image color grading lives
// on the job itself in `postProcess`. These are knobs that affect every export.
export interface Adjustments {
  // Detail recovery
  textureAmount: number;    // 0..200 %
  textureRadius: number;    // 1..8 px
  autoDust: boolean;

  // Composition
  shadowOpacity: number;    // 0..100 %
  marginPercent: number;    // 0..30 %

  // Reference: what temperature the user's flash actually fires at.
  // Used for informational delta vs EXIF; not auto-applied.
  declaredFlashTempK: number;
}

export const defaultAdjustments: Adjustments = {
  textureAmount: 0,
  textureRadius: 2,
  autoDust: false,

  shadowOpacity: 0,
  marginPercent: 8,

  declaredFlashTempK: 5800,
};

export interface ExifInfo {
  make?: string;
  model?: string;
  whiteBalance?: string;     // "Auto" | "Manual" | "Flash" etc (resolved)
  lightSource?: string;
  colorTemperatureK?: number;
  iso?: number;
  shutter?: string;          // "1/200"
  aperture?: string;         // "f/8"
  flashFired?: boolean;
}

export interface ImageJob {
  id: string;
  file: File;
  name: string;
  status: JobStatus;
  error?: string;
  width?: number;
  height?: number;
  exif?: ExifInfo;
  straighten: StraightenState;
  postProcess: PostProcess;

  // Source preview bitmap (decoded once, used by the live editor canvas).
  sourceBitmap?: ImageBitmap;

  // Pipeline outputs (held client-side only).
  // After Process, baseProductCanvas + matte + bbox + side fully describe the
  // composition. Post-process tweaks redraw `finalCanvas` from these without
  // re-running the pipeline.
  baseProductCanvas?: OffscreenCanvas;  // RGBA: product on transparent (post texture)
  matte?: ImageData;                    // alpha channel
  bbox?: { x: number; y: number; w: number; h: number };
  squareSide?: number;
  finalCanvas?: OffscreenCanvas;        // current rendered preview (post-grade)
}

export type ExportFormat = "png-white" | "png-transparent" | "jpeg";

export interface ExportSettings {
  scope: "selected" | "processed" | "queue";
  sizes: number[];          // px sizes; "Full" handled separately via includeFull
  includeFull: boolean;
  formats: ExportFormat[];
  jpegQuality: number;      // 1..100
  filenamePattern: string;  // tokens: {name} {w} {h} {size} {format} {ext}
  bundle: "auto" | "always-zip" | "never-zip";
}

export const defaultExportSettings: ExportSettings = {
  scope: "processed",
  sizes: [500, 1000, 2000],
  includeFull: true,
  formats: ["png-white"],
  jpegQuality: 92,
  filenamePattern: "{name}_{size}.{ext}",
  bundle: "auto",
};
