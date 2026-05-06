"use client";
import { useStore } from "@/lib/store";
import { Adjustments } from "@/lib/types";

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}

function Slider({ label, value, min, max, step = 1, unit = "", onChange }: SliderProps) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between text-xs text-zinc-400">
        <span>{label}</span>
        <span className="font-mono text-zinc-300">{`${value}${unit}`}</span>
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

// Global pipeline settings shared by all jobs. Per-image color grading lives
// in PostProcessPanel.
export function AdjustmentPanel() {
  const adj = useStore((s) => s.adjustments);
  const set = useStore((s) => s.setAdjustment);
  const reset = useStore((s) => s.resetAdjustments);

  const k =
    <K extends keyof Adjustments>(key: K) =>
    (v: number) =>
      set(key, v as Adjustments[K]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-xs uppercase tracking-wider text-zinc-500">Pipeline (all images)</div>
        <button onClick={reset} className="text-xs text-zinc-400 hover:text-zinc-200">
          Reset
        </button>
      </div>

      <div className="space-y-3">
        <div className="text-xs uppercase tracking-wider text-zinc-500">Texture recovery</div>
        <Slider label="Amount" value={adj.textureAmount} min={0} max={200} unit="%" onChange={k("textureAmount")} />
        <Slider label="Radius" value={adj.textureRadius} min={1} max={8} unit="px" onChange={k("textureRadius")} />
        <div className="text-[11px] text-zinc-500">
          Reinjects high-frequency detail from the untouched original. Default 0 = pass-through.
        </div>
      </div>

      <div className="border-t border-zinc-800 pt-3 space-y-3">
        <div className="text-xs uppercase tracking-wider text-zinc-500">Composition</div>
        <Slider label="Shadow" value={adj.shadowOpacity} min={0} max={100} unit="%" onChange={k("shadowOpacity")} />
        <Slider label="Margin" value={adj.marginPercent} min={0} max={30} unit="%" onChange={k("marginPercent")} />
        <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
          <div className="text-sm text-zinc-200">Auto dust / spot removal</div>
          <button
            type="button"
            role="switch"
            aria-checked={adj.autoDust}
            onClick={() => set("autoDust", !adj.autoDust)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              adj.autoDust
                ? "bg-gradient-to-r from-violet-500 to-fuchsia-500"
                : "bg-zinc-700"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition-transform ${
                adj.autoDust ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </div>

      <div className="border-t border-zinc-800 pt-3 space-y-3">
        <div className="text-xs uppercase tracking-wider text-zinc-500">Flash reference</div>
        <Slider
          label="Declared flash temp"
          value={adj.declaredFlashTempK}
          min={4500}
          max={7500}
          step={50}
          unit=" K"
          onChange={k("declaredFlashTempK")}
        />
        <div className="text-[11px] text-zinc-500">
          Informational. Compared against EXIF for reference; not auto-applied.
        </div>
      </div>
    </div>
  );
}
