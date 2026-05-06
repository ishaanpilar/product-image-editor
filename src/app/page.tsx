"use client";
import { AdjustmentPanel } from "@/components/AdjustmentPanel";
import { BatchQueue } from "@/components/BatchQueue";
import { Dropzone } from "@/components/Dropzone";
import { EditorCanvas } from "@/components/EditorCanvas";
import { ExportPanel } from "@/components/ExportPanel";
import { PostProcessPanel } from "@/components/PostProcessPanel";
import { StraightenPanel } from "@/components/StraightenPanel";

export default function Page() {
  return (
    <main className="grid h-screen grid-cols-[320px_1fr_340px] gap-3 p-3">
      <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-xl bg-zinc-900/40 p-3">
        <div className="text-sm font-semibold tracking-tight">Product Image Editor</div>
        <Dropzone />
        <BatchQueue />
        <div className="border-t border-zinc-800 pt-3">
          <StraightenPanel />
        </div>
        <div className="mt-auto">
          <ExportPanel />
        </div>
      </aside>

      <section className="min-h-0 rounded-xl bg-zinc-900/40 p-3">
        <EditorCanvas />
      </section>

      <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-xl bg-zinc-900/40 p-3">
        <PostProcessPanel />
        <div className="border-t border-zinc-800 pt-3">
          <AdjustmentPanel />
        </div>
      </aside>
    </main>
  );
}
