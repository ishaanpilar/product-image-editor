"use client";
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { suggestStraightenAngle } from "@/lib/pipeline/straighten";
import { readExif } from "@/lib/pipeline/exif";

// Straighten controls + EXIF info for the currently-selected job.
// Source bitmap decoding is owned by EditorCanvas; this panel reuses it.

export function StraightenPanel() {
  const job = useStore((s) => s.jobs.find((j) => j.id === s.selectedId));
  const setStraighten = useStore((s) => s.setStraighten);
  const updateJob = useStore((s) => s.updateJob);

  // Read EXIF once.
  useEffect(() => {
    if (!job) return;
    if (job.exif !== undefined) return;
    let cancelled = false;
    (async () => {
      const exif = await readExif(job.file);
      if (cancelled) return;
      updateJob(job.id, { exif });
    })();
    return () => {
      cancelled = true;
    };
  }, [job?.id, job?.exif, updateJob, job]);

  // Auto-suggest angle once the source bitmap is decoded.
  useEffect(() => {
    if (!job?.sourceBitmap) return;
    if (job.straighten.suggestedAngleDeg !== undefined) return;
    let cancelled = false;
    (async () => {
      try {
        const angle = await suggestStraightenAngle(job.sourceBitmap!);
        if (cancelled) return;
        setStraighten(job.id, { suggestedAngleDeg: angle ?? 0 });
      } catch {
        if (!cancelled) setStraighten(job.id, { suggestedAngleDeg: 0 });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [job?.id, job?.sourceBitmap, job?.straighten.suggestedAngleDeg, setStraighten, job]);

  if (!job) {
    return <div className="text-xs text-zinc-500">Select an image to adjust.</div>;
  }

  const angle = job.straighten.angleDeg;
  const suggested = job.straighten.suggestedAngleDeg;

  const setAngle = (v: number) => setStraighten(job.id, { angleDeg: v });
  const apply = (v: number) => setAngle(Math.max(-15, Math.min(15, v)));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xs uppercase tracking-wider text-zinc-500">Straighten</div>
        <button
          onClick={() => setAngle(0)}
          className="text-xs text-zinc-400 hover:text-zinc-200"
        >
          Reset
        </button>
      </div>

      <label className="block">
        <div className="mb-1 flex items-center justify-between text-xs text-zinc-400">
          <span>Angle</span>
          <span className="font-mono text-zinc-300">{angle.toFixed(2)}°</span>
        </div>
        <input
          type="range"
          className="w-full"
          min={-15}
          max={15}
          step={0.05}
          value={angle}
          onChange={(e) => apply(Number(e.target.value))}
        />
      </label>

      {suggested !== undefined && Math.abs(suggested) >= 0.15 && (
        <button
          onClick={() => apply(suggested)}
          className="w-full rounded-md border border-zinc-700 px-2 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
        >
          Use suggested: {suggested.toFixed(2)}°
        </button>
      )}

      <ExifReadout exif={job.exif} />
    </div>
  );
}

function ExifReadout({ exif }: { exif?: import("@/lib/types").ExifInfo }) {
  if (!exif || Object.keys(exif).length === 0) return null;
  const rows: Array<[string, string]> = [];
  if (exif.make || exif.model) rows.push(["Camera", `${exif.make ?? ""} ${exif.model ?? ""}`.trim()]);
  if (exif.whiteBalance) rows.push(["WB mode", exif.whiteBalance]);
  if (exif.lightSource) rows.push(["Light source", exif.lightSource]);
  if (exif.colorTemperatureK) rows.push(["Color temp", `${exif.colorTemperatureK} K`]);
  if (exif.iso) rows.push(["ISO", String(exif.iso)]);
  if (exif.shutter) rows.push(["Shutter", exif.shutter]);
  if (exif.aperture) rows.push(["Aperture", exif.aperture]);
  if (exif.flashFired !== undefined) rows.push(["Flash", exif.flashFired ? "Fired" : "Did not fire"]);
  if (rows.length === 0) return null;
  return (
    <div className="rounded border border-zinc-800 bg-zinc-900/40 p-2">
      <div className="mb-1 text-xs uppercase tracking-wider text-zinc-500">EXIF</div>
      <dl className="grid grid-cols-[80px_1fr] gap-x-2 gap-y-0.5 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-zinc-500">{k}</dt>
            <dd className="font-mono text-zinc-300">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
