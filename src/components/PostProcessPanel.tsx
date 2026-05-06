"use client";
import { useStore } from "@/lib/store";
import { PostProcess } from "@/lib/types";

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display?: (v: number) => string;
  unit?: string;
  onChange: (v: number) => void;
}

function Slider({ label, value, min, max, step = 1, display, unit = "", onChange }: SliderProps) {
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
    return <div className="text-xs text-zinc-500">Select an image to grade.</div>;
  }
  if (!job.baseProductCanvas) {
    return (
      <div className="text-xs text-zinc-500">
        Process this image first to enable color correction.
      </div>
    );
  }

  const pp = job.postProcess;
  const k = <K extends keyof PostProcess>(key: K) => (v: PostProcess[K]) =>
    setPP(job.id, { [key]: v } as Partial<PostProcess>);

  const tempLabel = (v: number) => (v === 0 ? "as-shot" : `${v} K`);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-xs uppercase tracking-wider text-zinc-500">Color</div>
        <button onClick={() => reset(job.id)} className="text-xs text-zinc-400 hover:text-zinc-200">
          Reset
        </button>
      </div>

      {/* Auto Color Correct */}
      <button
        onClick={() => k("autoCorrect")(!pp.autoCorrect)}
        className={`w-full rounded-md px-3 py-2 text-sm font-medium transition-colors ${
          pp.autoCorrect
            ? "bg-sky-500 text-zinc-900 hover:bg-sky-400"
            : "bg-zinc-700 text-zinc-200 hover:bg-zinc-600"
        }`}
      >
        {pp.autoCorrect ? "Auto Correct: On" : "Auto Correct"}
      </button>
      {pp.autoCorrect && (
        <div className="text-[11px] text-zinc-500">
          Exposure, highlights, shadows, and colour vibrancy are adjusted automatically to balance the image.
        </div>
      )}

      <div className="border-t border-zinc-800 pt-3 space-y-3">
        <Slider
          label="Temperature"
          value={pp.temperatureK}
          min={0}
          max={7500}
          step={50}
          display={tempLabel}
          onChange={(v) => setPP(job.id, { temperatureK: v < 4500 ? 0 : v })}
        />
      </div>

      <div className="border-t border-zinc-800 pt-3 space-y-3">
        <Slider
          label="Edge sharpness"
          value={pp.matteEdge}
          min={0}
          max={100}
          onChange={k("matteEdge") as (v: number) => void}
        />
        <div className="text-[11px] text-zinc-500">
          Edge sharpness changes take effect on next Process.
        </div>
      </div>
    </div>
  );
}
