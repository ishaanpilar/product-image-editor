"use client";
import { useState } from "react";
import { downloadZip } from "client-zip";
import { useStore } from "@/lib/store";
import { runFullPipeline } from "@/lib/pipeline/runPipeline";
import { composeFinal } from "@/lib/pipeline/composeFinal";
import { resampleSquare } from "@/lib/pipeline/resample";
import { canvasToPng } from "@/lib/pipeline/exportPng";
import { exportSizes } from "@/lib/types";

export function ExportPanel() {
  const jobs = useStore((s) => s.jobs);
  const adj = useStore((s) => s.adjustments);
  const setStatus = useStore((s) => s.setStatus);
  const updateJob = useStore((s) => s.updateJob);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string>("");

  // Process every job that hasn't been processed yet (no baseProductCanvas).
  // Stops at the first error; user can retry.
  async function processAll() {
    if (busy) return;
    setBusy(true);
    try {
      for (let i = 0; i < jobs.length; i++) {
        const j = useStore.getState().jobs[i];
        if (!j || j.baseProductCanvas) continue;
        setProgress(`Processing ${i + 1}/${jobs.length}: ${j.name}`);
        try {
          const result = await runFullPipeline(
            j.file,
            adj,
            j.straighten,
            j.postProcess.matteEdge,
            { onStatus: (s) => setStatus(j.id, s) }
          );
          updateJob(j.id, {
            baseProductCanvas: result.baseProductCanvas,
            matte: result.matte,
            bbox: result.bbox,
            squareSide: result.squareSide,
            width: result.width,
            height: result.height,
          });
          setStatus(j.id, "done");
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          setStatus(j.id, "error", msg);
        }
      }
      setProgress("Process complete. Use the Color grade panel to fine-tune, then click Download.");
    } finally {
      setBusy(false);
    }
  }

  // Download = re-run cheap composite at full res, multi-size, ZIP it up.
  async function downloadAll() {
    if (busy) return;
    setBusy(true);
    try {
      const files: { name: string; lastModified?: Date; input: Blob }[] = [];
      const ready = useStore.getState().jobs.filter((j) => j.baseProductCanvas);
      if (ready.length === 0) {
        setProgress("No processed images to download. Click Process first.");
        return;
      }

      for (let i = 0; i < ready.length; i++) {
        const j = ready[i];
        const baseName = j.name.replace(/\.[^.]+$/, "");
        setStatus(j.id, "exporting");

        const fullSquare = composeFinal({
          baseProductCanvas: j.baseProductCanvas!,
          matte: j.matte!,
          bbox: j.bbox!,
          squareSide: j.squareSide!,
          adj,
          pp: j.postProcess,
        });

        for (const sz of exportSizes) {
          const targetSide = sz.pixels === "full" ? fullSquare.width : sz.pixels;
          setProgress(`Encoding ${baseName}_${sz.filenameSuffix}.png`);
          const resized = await resampleSquare(fullSquare, targetSide);
          const blob = await canvasToPng(resized);
          files.push({
            name: `${baseName}_${sz.filenameSuffix}.png`,
            input: blob,
          });
        }
        setStatus(j.id, "done");
      }

      setProgress("Zipping…");
      const zipBlob = await downloadZip(files).blob();
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "product-images.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setProgress(`Exported ${files.length} files.`);
    } finally {
      setBusy(false);
    }
  }

  const unprocessed = jobs.filter((j) => !j.baseProductCanvas).length;
  const processed = jobs.length - unprocessed;

  return (
    <div className="space-y-2">
      <div className="text-xs uppercase tracking-wider text-zinc-500">Pipeline</div>
      <div className="text-[11px] text-zinc-500">
        Step 1: Process (decode + cutout). Step 2: Color-grade per image. Step 3: Download.
      </div>
      <button
        onClick={processAll}
        disabled={busy || unprocessed === 0}
        className="w-full rounded-md bg-sky-500 px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? "Working…" : unprocessed === 0 ? "All processed" : `Process (${unprocessed})`}
      </button>
      <button
        onClick={downloadAll}
        disabled={busy || processed === 0}
        className="w-full rounded-md bg-emerald-500 px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {processed === 0 ? "Process first" : `Download ZIP (${processed})`}
      </button>
      {progress && <div className="text-xs text-zinc-500">{progress}</div>}
    </div>
  );
}
