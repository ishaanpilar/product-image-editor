"use client";
import { ExportSettings, defaultExportSettings } from "./types";

const STORAGE_KEY = "exportSettings.v1";

// Persist last-used export settings to localStorage. On schema mismatch or
// parse error we fall back to defaults silently — never crash the app.

export function loadExportSettings(): ExportSettings {
  if (typeof window === "undefined") return { ...defaultExportSettings };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...defaultExportSettings };
    const parsed = JSON.parse(raw) as Partial<ExportSettings>;
    return sanitize({ ...defaultExportSettings, ...parsed });
  } catch {
    return { ...defaultExportSettings };
  }
}

export function saveExportSettings(s: ExportSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // storage may be full / disabled — non-fatal.
  }
}

function sanitize(s: ExportSettings): ExportSettings {
  const sizes = Array.isArray(s.sizes)
    ? Array.from(new Set(s.sizes.filter((n) => Number.isInteger(n) && n >= 100 && n <= 8000))).sort((a, b) => a - b)
    : defaultExportSettings.sizes;
  const formats = Array.isArray(s.formats) && s.formats.length > 0
    ? s.formats.filter((f) => f === "png-white" || f === "png-transparent" || f === "jpeg")
    : defaultExportSettings.formats;
  const jpegQuality = clamp(s.jpegQuality ?? defaultExportSettings.jpegQuality, 1, 100);
  const scope = s.scope === "selected" || s.scope === "queue" ? s.scope : "processed";
  const bundle = s.bundle === "always-zip" || s.bundle === "never-zip" ? s.bundle : "auto";
  const includeFull = typeof s.includeFull === "boolean" ? s.includeFull : true;
  const filenamePattern = typeof s.filenamePattern === "string" && s.filenamePattern.trim()
    ? s.filenamePattern
    : defaultExportSettings.filenamePattern;
  return { scope, sizes, includeFull, formats, jpegQuality, filenamePattern, bundle };
}

function clamp(v: number, lo: number, hi: number) { return v < lo ? lo : v > hi ? hi : v; }
