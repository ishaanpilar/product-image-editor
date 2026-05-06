import { Adjustments, ExportFormat, ExportSettings, ImageJob } from "../types";
import { composeFinal, composeFinalTransparent } from "./composeFinal";
import { encodeCanvas, extensionFor, formatTokenFor } from "./encodeCanvas";
import { resampleSquare } from "./resample";

export interface ExportFile {
  filename: string;
  blob: Blob;
}

export interface ExportProgress {
  phase: "compositing" | "encoding" | "done";
  jobIndex: number;
  jobCount: number;
  jobName: string;
  fileLabel?: string;
}

// Filter jobs into the user-chosen scope.
export function scopeJobs(
  jobs: ImageJob[],
  selectedId: string | null,
  scope: ExportSettings["scope"]
): ImageJob[] {
  if (scope === "selected") {
    return jobs.filter((j) => j.id === selectedId && j.baseProductCanvas);
  }
  if (scope === "queue") {
    return jobs.filter((j) => j.baseProductCanvas);
  }
  // 'processed' — anything that has been processed.
  return jobs.filter((j) => j.baseProductCanvas);
}

// Render filename pattern using the available tokens.
export function renderFilename(
  pattern: string,
  ctx: { name: string; size: number | "full"; w: number; h: number; format: ExportFormat }
): string {
  const ext = extensionFor(ctx.format);
  const formatToken = formatTokenFor(ctx.format);
  const sizeToken = ctx.size === "full" ? "full" : String(ctx.size);
  let out = pattern
    .replace(/\{name\}/g, sanitize(ctx.name))
    .replace(/\{size\}/g, sizeToken)
    .replace(/\{w\}/g, String(ctx.w))
    .replace(/\{h\}/g, String(ctx.h))
    .replace(/\{format\}/g, formatToken)
    .replace(/\{ext\}/g, ext);
  if (!out.toLowerCase().endsWith(`.${ext}`)) out = `${out}.${ext}`;
  return out;
}

function sanitize(name: string): string {
  return name.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]/g, "_");
}

// Drives the actual export pipeline. Returns the file array; the caller
// decides whether to ZIP or trigger direct download.
export async function runExport(
  jobs: ImageJob[],
  adj: Adjustments,
  settings: ExportSettings,
  onProgress?: (p: ExportProgress) => void
): Promise<ExportFile[]> {
  const out: ExportFile[] = [];

  // Build (size, label) list once per export. "Full" means each job's own
  // squareSide — handled per-job inside the loop.
  const explicitSizes = [...settings.sizes].sort((a, b) => b - a);

  for (let ji = 0; ji < jobs.length; ji++) {
    const job = jobs[ji];
    if (!job.baseProductCanvas || !job.matte || !job.bbox || !job.squareSide) continue;

    onProgress?.({ phase: "compositing", jobIndex: ji, jobCount: jobs.length, jobName: job.name });

    const composeInput = {
      baseProductCanvas: job.baseProductCanvas,
      matte: job.matte,
      bbox: job.bbox,
      squareSide: job.squareSide,
      adj,
      pp: job.postProcess,
    };

    // Compose ONCE per format (white vs transparent), then resample for sizes.
    const fullCanvases: Partial<Record<ExportFormat, OffscreenCanvas>> = {};
    if (settings.formats.includes("png-white") || settings.formats.includes("jpeg")) {
      fullCanvases["png-white"] = composeFinal(composeInput);
      // JPEG reuses the white canvas (it's opaque RGB on white).
      fullCanvases["jpeg"] = fullCanvases["png-white"];
    }
    if (settings.formats.includes("png-transparent")) {
      fullCanvases["png-transparent"] = composeFinalTransparent(composeInput);
    }

    const sizesForThisJob: Array<number | "full"> = [];
    if (settings.includeFull) sizesForThisJob.push("full");
    for (const s of explicitSizes) sizesForThisJob.push(s);

    for (const format of settings.formats) {
      const fullCanvas = fullCanvases[format];
      if (!fullCanvas) continue;

      for (const sz of sizesForThisJob) {
        const targetSide = sz === "full" ? fullCanvas.width : sz;
        const fileLabel = `${stripExt(job.name)} ${sz}px ${format}`;
        onProgress?.({
          phase: "encoding",
          jobIndex: ji,
          jobCount: jobs.length,
          jobName: job.name,
          fileLabel,
        });

        const resized = await resampleSquare(fullCanvas, targetSide);
        const blob = await encodeCanvas(resized, {
          format,
          jpegQuality: settings.jpegQuality,
        });
        const filename = renderFilename(settings.filenamePattern, {
          name: job.name,
          size: sz,
          w: targetSide,
          h: targetSide,
          format,
        });
        out.push({ filename, blob });
      }
    }
  }

  onProgress?.({ phase: "done", jobIndex: jobs.length, jobCount: jobs.length, jobName: "" });
  return out;
}

function stripExt(name: string) {
  return name.replace(/\.[^.]+$/, "");
}
