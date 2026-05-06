"use client";
import { AdjustmentPanel } from "@/components/AdjustmentPanel";
import { BatchQueue } from "@/components/BatchQueue";
import { Dropzone } from "@/components/Dropzone";
import { EditorCanvas } from "@/components/EditorCanvas";
import { ExportPanel } from "@/components/ExportPanel";
import { PostProcessPanel } from "@/components/PostProcessPanel";
import { StraightenPanel } from "@/components/StraightenPanel";
import Link from "next/link";

export default function EditorPage() {
  return (
    <main className="grid h-screen grid-cols-[340px_1fr_360px] gap-3 p-3">
      <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4 backdrop-blur-sm">
        <Link href="/" className="group flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 text-sm font-bold text-white shadow-lg shadow-violet-500/30">
            E
          </div>
          <div className="text-sm font-semibold tracking-tight text-zinc-100 group-hover:text-white">
            Ecom Photomeister
          </div>
        </Link>
        <Dropzone />
        <BatchQueue />
        <div className="border-t border-zinc-800 pt-3">
          <StraightenPanel />
        </div>
        <div className="mt-auto">
          <ExportPanel />
        </div>
      </aside>

      <section className="min-h-0 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-3 backdrop-blur-sm">
        <EditorCanvas />
      </section>

      <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4 backdrop-blur-sm">
        <PostProcessPanel />
        <div className="border-t border-zinc-800 pt-3">
          <AdjustmentPanel />
        </div>
      </aside>
    </main>
  );
}
