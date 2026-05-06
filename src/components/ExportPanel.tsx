"use client";
import { useEffect, useState } from "react";
import { downloadZip } from "client-zip";
import { useStore } from "@/lib/store";
import { runFullPipeline } from "@/lib/pipeline/runPipeline";
import { runExport, scopeJobs } from "@/lib/pipeline/runExport";
import { defaultExportSettings, ExportSettings } from "@/lib/types";
import { loadExportSettings, saveExportSettings } from "@/lib/exportSettings";
import { ExportDialog } from "./ExportDialog";

export function ExportPanel() {
  const jobs = useStore((s) => s.jobs);
  const selectedId = useStore((s) => s.selectedId);
  const adj = useStore((s) => s.adjustments);
  const setStatus = useStore((s) => s.setStatus);
  const updateJob = useStore((s) => s.updateJob);

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string>("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [settings, setSettings] = useState<ExportSettings>(defaultExportSettings);

  // Hydrate settings from localStorage on mount.
  useEffect(() => {
    setSettings(loadExportSettings());
  }, []);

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
      setProgress("Process complete. Configure export settings, then Export.");
    } finally {
      setBusy(false);
    }
  }

  async function doExport(s: ExportSettings) {
    if (busy) return;
    setBusy(true);
    setDialogOpen(false);
    saveExportSettings(s);
    setSettings(s);
    try {
      const scoped = scopeJobs(useStore.getState().jobs, selectedId, s.scope);
      if (scoped.length === 0) {
        setProgress("Nothing to export in selected scope.");
        return;
      }
      for (const j of scoped) setStatus(j.id, "exporting");

      const files = await runExport(scoped, adj, s, (p) => {
        if (p.phase === "encoding") {
          setProgress(`Encoding: ${p.fileLabel ?? p.jobName}`);
        } else if (p.phase === "compositing") {
          setProgress(`Compositing ${p.jobIndex + 1}/${p.jobCount}: ${p.jobName}`);
        }
      });

      for (const j of scoped) setStatus(j.id, "done");

      if (files.length === 0) {
        setProgress("No files produced.");
        return;
      }

      const wantZip =
        s.bundle === "always-zip" || (s.bundle === "auto" && files.length > 1);

      if (!wantZip && files.length === 1) {
        triggerDownload(files[0].blob, files[0].filename);
        setProgress(`Exported ${files[0].filename}.`);
        return;
      }

      if (!wantZip && files.length > 1) {
        // never-zip: trigger N direct downloads with small delay so the
        // browser doesn't drop them.
        for (const f of files) {
          triggerDownload(f.blob, f.filename);
          await new Promise((r) => setTimeout(r, 120));
        }
        setProgress(`Exported ${files.length} files individually.`);
        return;
      }

      setProgress(`Zipping ${files.length} files…`);
      const zipBlob = await downloadZip(
        files.map((f) => ({ name: f.filename, input: f.blob }))
      ).blob();
      const stamp = new Date().toISOString().slice(0, 10);
      triggerDownload(zipBlob, `product-images-${stamp}.zip`);
      setProgress(`Exported ${files.length} files in ZIP.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setProgress(`Export failed: ${msg}`);
    } finally {
      setBusy(false);
    }
  }

  const unprocessed = jobs.filter((j) => !j.baseProductCanvas).length;
  const processed = jobs.length - unprocessed;
  const selectedJob = jobs.find((j) => j.id === selectedId);
  const selectedAvailable = !!(selectedJob && selectedJob.baseProductCanvas);

  return (
    <div className="space-y-2">
      <div className="text-xs uppercase tracking-wider text-zinc-500">Pipeline</div>
      <div className="text-[11px] text-zinc-500">
        Step 1: Process. Step 2: Color-grade. Step 3: Export.
      </div>
      <button
        onClick={processAll}
        disabled={busy || unprocessed === 0}
        className="w-full rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-3 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/30 transition hover:shadow-violet-500/50 disabled:cursor-not-allowed disabled:from-zinc-700 disabled:to-zinc-700 disabled:text-zinc-400 disabled:shadow-none"
      >
        {busy ? "Working…" : unprocessed === 0 ? "All processed" : `Process (${unprocessed})`}
      </button>
      <button
        onClick={() => setDialogOpen(true)}
        disabled={busy || processed === 0}
        className="w-full rounded-xl border border-zinc-700 bg-zinc-800/60 px-3 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-zinc-600 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {processed === 0 ? "Process first" : `Export… (${processed} ready)`}
      </button>
      {progress && <div className="text-xs text-zinc-500">{progress}</div>}

      <ExportDialog
        open={dialogOpen}
        initial={settings}
        jobCount={jobs.length}
        selectedJobName={selectedJob?.name}
        processedCount={processed}
        queueCount={jobs.length}
        selectedAvailable={selectedAvailable}
        onCancel={() => setDialogOpen(false)}
        onConfirm={doExport}
      />
    </div>
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
