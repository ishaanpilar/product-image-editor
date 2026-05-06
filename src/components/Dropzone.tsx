"use client";
import { useCallback, useRef, useState } from "react";
import { useStore } from "@/lib/store";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/tiff"];

export function Dropzone() {
  const addFiles = useStore((s) => s.addFiles);
  const inputRef = useRef<HTMLInputElement>(null);
  const [hover, setHover] = useState(false);

  const handle = useCallback(
    (files: FileList | null) => {
      if (!files) return;
      const arr = Array.from(files).filter(
        (f) => ACCEPTED.includes(f.type) || /\.(jpe?g|png|webp|avif|tiff?)$/i.test(f.name)
      );
      if (arr.length) addFiles(arr);
    },
    [addFiles]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setHover(true);
      }}
      onDragLeave={() => setHover(false)}
      onDrop={(e) => {
        e.preventDefault();
        setHover(false);
        handle(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition ${
        hover ? "border-emerald-400 bg-emerald-400/5" : "border-zinc-700 hover:border-zinc-500"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED.join(",")}
        className="hidden"
        onChange={(e) => handle(e.target.files)}
      />
      <div className="text-sm text-zinc-300">
        <div className="text-base font-medium">Drop product photos here</div>
        <div className="mt-1 text-zinc-500">
          JPEG / PNG / TIFF — up to ~50MP. Click to choose files.
        </div>
      </div>
    </div>
  );
}
