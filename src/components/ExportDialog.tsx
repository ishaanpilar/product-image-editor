"use client";
import { useEffect, useMemo, useState } from "react";
import { ExportFormat, ExportSettings } from "@/lib/types";
import { renderFilename } from "@/lib/pipeline/runExport";

interface Props {
  open: boolean;
  initial: ExportSettings;
  jobCount: number;        // count of in-scope jobs for current scope, recomputed on scope change in parent
  selectedJobName?: string;
  processedCount: number;
  queueCount: number;
  selectedAvailable: boolean;
  onCancel: () => void;
  onConfirm: (settings: ExportSettings) => void;
}

const FORMAT_LABELS: Record<ExportFormat, string> = {
  "png-white": "PNG (white background)",
  "png-transparent": "PNG (transparent)",
  "jpeg": "JPEG",
};

export function ExportDialog({
  open,
  initial,
  selectedJobName,
  processedCount,
  queueCount,
  selectedAvailable,
  onCancel,
  onConfirm,
}: Props) {
  const [settings, setSettings] = useState<ExportSettings>(initial);
  const [customSizeInput, setCustomSizeInput] = useState("");

  // Reset working settings when dialog reopens.
  useEffect(() => {
    if (open) setSettings(initial);
  }, [open, initial]);

  // Esc to cancel, Enter to confirm.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) confirm();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, settings]);

  const scopeCount = useMemo(() => {
    if (settings.scope === "selected") return selectedAvailable ? 1 : 0;
    return settings.scope === "queue" ? queueCount : processedCount;
  }, [settings.scope, queueCount, processedCount, selectedAvailable]);

  const sizeCount = (settings.includeFull ? 1 : 0) + settings.sizes.length;
  const fileCount = scopeCount * sizeCount * settings.formats.length;

  const previewFilename = useMemo(() => {
    const sample = settings.scope === "selected" && selectedJobName
      ? selectedJobName
      : "product";
    const firstFormat = settings.formats[0] ?? "png-white";
    const firstSize: number | "full" = settings.includeFull ? "full" : settings.sizes[0] ?? 2000;
    const sizePx = firstSize === "full" ? 4000 : firstSize;
    return renderFilename(settings.filenamePattern, {
      name: sample,
      size: firstSize,
      w: sizePx,
      h: sizePx,
      format: firstFormat,
    });
  }, [settings, selectedJobName]);

  const estimatedBytes = useMemo(() => {
    let total = 0;
    const includes = settings.formats;
    const allSizes = (settings.includeFull ? [4000] : []).concat(settings.sizes); // approx full = 4000²
    for (const sz of allSizes) {
      const px = sz * sz;
      if (includes.includes("png-white")) total += px * 3 * 0.5;
      if (includes.includes("png-transparent")) total += px * 4 * 0.5;
      if (includes.includes("jpeg")) total += px * 3 * (settings.jpegQuality / 600);
    }
    return total * scopeCount;
  }, [settings, scopeCount]);

  const canConfirm =
    fileCount > 0 &&
    settings.formats.length > 0 &&
    (settings.includeFull || settings.sizes.length > 0);

  function confirm() {
    if (!canConfirm) return;
    onConfirm(settings);
  }

  function toggleFormat(f: ExportFormat) {
    setSettings((s) => ({
      ...s,
      formats: s.formats.includes(f) ? s.formats.filter((x) => x !== f) : [...s.formats, f],
    }));
  }

  function toggleSize(n: number) {
    setSettings((s) => ({
      ...s,
      sizes: s.sizes.includes(n) ? s.sizes.filter((x) => x !== n) : [...s.sizes, n].sort((a, b) => a - b),
    }));
  }

  function addCustomSize() {
    const n = parseInt(customSizeInput, 10);
    if (!Number.isInteger(n) || n < 100 || n > 8000) return;
    setSettings((s) => ({
      ...s,
      sizes: s.sizes.includes(n) ? s.sizes : [...s.sizes, n].sort((a, b) => a - b),
    }));
    setCustomSizeInput("");
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70" onClick={onCancel}>
      <div
        className="w-[520px] max-w-[95vw] rounded-xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="text-sm font-semibold tracking-tight">Export settings</div>
          <button onClick={onCancel} className="text-zinc-500 hover:text-zinc-300" aria-label="Close">
            ×
          </button>
        </div>

        <div className="space-y-4 text-sm">
          {/* Scope */}
          <Section title="Scope">
            <div className="flex flex-wrap gap-2">
              <ScopeChip
                label={`Selected${selectedJobName ? ` (${truncate(selectedJobName, 24)})` : ""}`}
                active={settings.scope === "selected"}
                disabled={!selectedAvailable}
                onClick={() => setSettings((s) => ({ ...s, scope: "selected" }))}
              />
              <ScopeChip
                label={`All processed (${processedCount})`}
                active={settings.scope === "processed"}
                onClick={() => setSettings((s) => ({ ...s, scope: "processed" }))}
              />
              <ScopeChip
                label={`Entire queue (${queueCount})`}
                active={settings.scope === "queue"}
                onClick={() => setSettings((s) => ({ ...s, scope: "queue" }))}
              />
            </div>
          </Section>

          {/* Sizes */}
          <Section title="Sizes">
            <div className="flex flex-wrap items-center gap-2">
              <Checkbox
                label="Full (native)"
                checked={settings.includeFull}
                onChange={(v) => setSettings((s) => ({ ...s, includeFull: v }))}
              />
              {[2000, 1500, 1000, 800, 500].map((n) => (
                <Checkbox
                  key={n}
                  label={`${n}`}
                  checked={settings.sizes.includes(n)}
                  onChange={() => toggleSize(n)}
                />
              ))}
              {settings.sizes
                .filter((n) => ![2000, 1500, 1000, 800, 500].includes(n))
                .map((n) => (
                  <span key={n} className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs">
                    {n}
                    <button
                      onClick={() => toggleSize(n)}
                      className="text-zinc-500 hover:text-rose-400"
                      aria-label={`Remove ${n}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              <div className="ml-auto flex items-center gap-1">
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="Custom"
                  value={customSizeInput}
                  onChange={(e) => setCustomSizeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomSize();
                    }
                  }}
                  className="w-20 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200"
                />
                <button
                  onClick={addCustomSize}
                  className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
                >
                  +
                </button>
              </div>
            </div>
          </Section>

          {/* Formats */}
          <Section title="Formats">
            <div className="space-y-2">
              {(Object.keys(FORMAT_LABELS) as ExportFormat[]).map((f) => (
                <Checkbox
                  key={f}
                  label={FORMAT_LABELS[f]}
                  checked={settings.formats.includes(f)}
                  onChange={() => toggleFormat(f)}
                />
              ))}
              {settings.formats.includes("jpeg") && (
                <div className="pl-6 pt-1">
                  <label className="block">
                    <div className="mb-1 flex items-center justify-between text-xs text-zinc-400">
                      <span>JPEG quality</span>
                      <span className="font-mono text-zinc-300">{settings.jpegQuality}</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={100}
                      value={settings.jpegQuality}
                      onChange={(e) => setSettings((s) => ({ ...s, jpegQuality: Number(e.target.value) }))}
                      className="w-full"
                    />
                  </label>
                </div>
              )}
            </div>
          </Section>

          {/* Filename */}
          <Section title="Filename">
            <input
              value={settings.filenamePattern}
              onChange={(e) => setSettings((s) => ({ ...s, filenamePattern: e.target.value }))}
              className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1.5 font-mono text-xs text-zinc-200"
              placeholder="{name}_{size}.{ext}"
            />
            <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-500">
              <span>Tokens: {"{name} {w} {h} {size} {format} {ext}"}</span>
              <span className="font-mono text-zinc-400">{previewFilename}</span>
            </div>
          </Section>

          {/* Bundling */}
          <Section title="Bundling">
            <div className="flex flex-wrap gap-2">
              {(["auto", "always-zip", "never-zip"] as const).map((b) => (
                <ScopeChip
                  key={b}
                  label={b === "auto" ? "Auto" : b === "always-zip" ? "Always ZIP" : "Direct files"}
                  active={settings.bundle === b}
                  onClick={() => setSettings((s) => ({ ...s, bundle: b }))}
                />
              ))}
            </div>
          </Section>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-zinc-800 pt-3 text-xs">
          <div className="text-zinc-500">
            {fileCount > 0
              ? `${fileCount} file${fileCount === 1 ? "" : "s"} · ~${humanBytes(estimatedBytes)}`
              : "Nothing to export"}
          </div>
          <div className="flex gap-2">
            <button
              onClick={onCancel}
              className="rounded-md border border-zinc-700 px-3 py-1.5 text-zinc-300 hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              onClick={confirm}
              disabled={!canConfirm}
              className="rounded-md bg-emerald-500 px-4 py-1.5 font-medium text-zinc-900 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Export
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-xs uppercase tracking-wider text-zinc-500">{title}</div>
      {children}
    </div>
  );
}

function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-transparent px-2 py-1 text-xs text-zinc-300 hover:border-zinc-700">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function ScopeChip({
  label,
  active,
  disabled,
  onClick,
}: {
  label: string;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`rounded-full border px-3 py-1 text-xs ${
        active
          ? "border-emerald-500 bg-emerald-500/10 text-emerald-300"
          : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
      } disabled:cursor-not-allowed disabled:opacity-50`}
    >
      {label}
    </button>
  );
}

function truncate(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function humanBytes(b: number): string {
  if (b < 1024) return `${b | 0} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`;
  return `${(b / 1024 / 1024 / 1024).toFixed(2)} GB`;
}
