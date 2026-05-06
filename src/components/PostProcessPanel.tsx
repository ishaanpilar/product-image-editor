"use client";
import { useStore } from "@/lib/store";
import { PostProcess } from "@/lib/types";

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  display?: (v: number) => string;
  onChange: (v: number) => void;
}

function Slider({ label, value, min, max, step = 1, unit = "", display, onChange }: SliderProps) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between text-xs text-zinc-400">
        <span>{label}</span>
        <span className="font-mono text-zinc-300">{display ? display(value) : `${value}${unit}`}</span>
      </div>
      <input
        type="range"
        className="w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export function PostProcessPanel() {
  const job = useStore((s) => s.jobs.find((j) => j.id === s.selectedId));
  const setPP = useStore((s) => s.setPostProcess);
  const reset = useStore((s) => s.resetPostProcess);

  if (!job) {
    return (
      <div className="text-xs text-zinc-500">Select an image to grade.</div>
    );
  }
  if (!job.baseProductCanvas) {
    return (
      <div className="text-xs text-zinc-500">
        Process this image first to enable per-image color grading.
      </div>
    );
  }

  const pp = job.postProcess;
  const k =
    <K extends keyof PostProcess>(key: K) =>
    (v: number) =>
      setPP(job.id, { [key]: v as PostProcess[K] } as Partial<PostProcess>);

  const tempLabel = (v: number) => (v === 0 ? "as-shot" : `${v} K`);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-xs uppercase tracking-wider text-zinc-500">Color grade (per image)</div>
        <button onClick={() => reset(job.id)} className="text-xs text-zinc-400 hover:text-zinc-200">
          Reset
        </button>
      </div>

      <div className="space-y-3">
        <Slider label="Exposure" value={pp.exposureEV} min={-1} max={1} step={0.05} unit=" EV" onChange={k("exposureEV")} />
        <Slider label="Highlights" value={pp.highlights} min={-100} max={100} onChange={k("highlights")} />
        <Slider label="Shadows" value={pp.shadows} min={-100} max={100} onChange={k("shadows")} />
      </div>

      <div className="border-t border-zinc-800 pt-3 space-y-3">
        <div className="text-xs uppercase tracking-wider text-zinc-500">Color</div>
        <Slider
          label="Temperature"
          value={pp.temperatureK}
          min={0}
          max={7500}
          step={50}
          display={tempLabel}
          onChange={(v) => setPP(job.id, { temperatureK: v < 4500 ? 0 : v })}
        />
        <Slider label="Tint (G ↔ M)" value={pp.tint} min={-100} max={100} onChange={k("tint")} />
        <Slider label="Vibrance" value={pp.vibrance} min={-100} max={100} onChange={k("vibrance")} />
        <Slider label="Saturation" value={pp.saturation} min={-100} max={100} onChange={k("saturation")} />
      </div>

      <div className="border-t border-zinc-800 pt-3 space-y-3">
        <div className="text-xs uppercase tracking-wider text-zinc-500">Detail</div>
        <Slider label="Clarity" value={pp.clarity} min={-100} max={100} onChange={k("clarity")} />
        <Slider label="Edge sharpness" value={pp.matteEdge} min={0} max={100} onChange={k("matteEdge")} />
        <div className="text-[11px] text-zinc-500">
          Edge sharpness changes take effect on next Process (re-runs matte refinement).
        </div>
      </div>
    </div>
  );
}
