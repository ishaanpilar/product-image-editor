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

function Switch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
        checked
          ? "bg-gradient-to-r from-violet-500 to-fuchsia-500"
          : "bg-zinc-700"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition-transform ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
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

      {/* Auto Color Correct — modern card with toggle */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 text-violet-300">
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
                <path d="M8 1l1.5 4.5L14 7l-4.5 1.5L8 13l-1.5-4.5L2 7l4.5-1.5L8 1z" />
              </svg>
            </div>
            <div>
              <div className="text-sm font-medium text-zinc-100">Auto Correct</div>
              <div className="text-[10.5px] text-zinc-500">Smart exposure & color</div>
            </div>
          </div>
          <Switch
            checked={pp.autoCorrect}
            onChange={(v) => k("autoCorrect")(v)}
          />
        </div>
        {pp.autoCorrect && (
          <div className="mt-2.5 border-t border-zinc-800 pt-2.5 text-[11px] leading-relaxed text-zinc-500">
            Exposure, highlights, shadows and vibrance are auto-balanced from the image content.
          </div>
        )}
      </div>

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
