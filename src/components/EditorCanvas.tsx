"use client";
import { useEffect, useRef } from "react";
import { useStore } from "@/lib/store";
import { decodeFile } from "@/lib/pipeline/decode";
import { composeFinal } from "@/lib/pipeline/composeFinal";

// Three preview modes:
//   1. No job selected     → placeholder
//   2. Job pre-process     → live straighten preview on source bitmap
//   3. Job post-process    → live re-composite (post-grade) of pipeline output
//
// Decode-once-per-job: source bitmap is stored on the job in the global store
// so it survives re-renders and selection changes.

export function EditorCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const job = useStore((s) => s.jobs.find((j) => j.id === s.selectedId));
  const updateJob = useStore((s) => s.updateJob);

  const adj = useStore((s) => s.adjustments);

  // Kick off source decode whenever a job becomes selected and lacks one.
  useEffect(() => {
    if (!job) return;
    if (job.sourceBitmap) return;
    let cancelled = false;
    (async () => {
      try {
        const decoded = await decodeFile(job.file);
        if (cancelled) return;
        updateJob(job.id, {
          sourceBitmap: decoded.bitmap,
          width: decoded.width,
          height: decoded.height,
        });
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        updateJob(job.id, { status: "error", error: msg });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [job?.id, job?.sourceBitmap, updateJob, job]);

  // Re-render whenever any visual input changes.
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const size = Math.min(container.clientWidth, container.clientHeight);
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, size, size);

    if (!job) {
      drawPlaceholder(ctx, size, "No image selected");
      return;
    }

    // Mode 3: post-process — re-composite live with current grade.
    if (job.baseProductCanvas && job.matte && job.bbox && job.squareSide) {
      const composed = composeFinal({
        baseProductCanvas: job.baseProductCanvas,
        matte: job.matte,
        bbox: job.bbox,
        squareSide: job.squareSide,
        adj,
        pp: job.postProcess,
      });
      ctx.drawImage(composed, 0, 0, size, size);
      return;
    }

    // Mode 2: pre-process — show source bitmap with live straighten preview.
    if (job.sourceBitmap) {
      drawSourceWithStraighten(ctx, size, job.sourceBitmap, job.straighten.angleDeg);
      return;
    }

    drawPlaceholder(ctx, size, job.status === "error" ? `Error: ${job.error}` : "Loading…");
  }, [
    job?.id,
    job?.sourceBitmap,
    job?.baseProductCanvas,
    job?.matte,
    job?.bbox,
    job?.squareSide,
    job?.straighten.angleDeg,
    job?.postProcess,
    job?.status,
    job?.error,
    adj,
    job,
  ]);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden rounded-xl checkerboard">
      <div className="absolute inset-0 flex items-center justify-center">
        <canvas ref={canvasRef} className="rounded-lg shadow-2xl" />
      </div>
      {job && (
        <div className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-xs text-zinc-300">
          {job.width && job.height ? `${job.width} × ${job.height}` : ""}
          {job.squareSide ? ` → ${job.squareSide}² sq.` : ""}
          {job.straighten.angleDeg !== 0 ? ` · tilt ${job.straighten.angleDeg.toFixed(2)}°` : ""}
        </div>
      )}
    </div>
  );
}

function drawPlaceholder(ctx: CanvasRenderingContext2D, size: number, msg: string) {
  ctx.fillStyle = "#1a1a1c";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#52525b";
  ctx.font = "14px ui-sans-serif, system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(msg, size / 2, size / 2);
}

function drawSourceWithStraighten(
  ctx: CanvasRenderingContext2D,
  size: number,
  bitmap: ImageBitmap,
  angleDeg: number
) {
  const angle = (angleDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const rotW = bitmap.width * cos + bitmap.height * sin;
  const rotH = bitmap.width * sin + bitmap.height * cos;
  const fit = (size * 0.96) / Math.max(rotW, rotH);
  const drawW = bitmap.width * fit;
  const drawH = bitmap.height * fit;

  ctx.fillStyle = "#0f0f10";
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(angle);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  if (angleDeg !== 0) {
    ctx.strokeStyle = "rgba(110, 231, 183, 0.6)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i++) {
      const x = (size * i) / 3;
      const y = (size * i) / 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
  }
}
