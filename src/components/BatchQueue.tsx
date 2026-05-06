"use client";
import { useStore } from "@/lib/store";
import { JobStatus } from "@/lib/types";

const statusLabel: Record<JobStatus, string> = {
  queued: "Queued",
  decoding: "Decoding",
  straightening: "Straightening",
  cutout: "Cutout",
  compositing: "Compositing",
  exporting: "Exporting",
  done: "Done",
  error: "Error",
};

const statusColor: Record<JobStatus, string> = {
  queued: "text-zinc-400",
  decoding: "text-sky-300",
  straightening: "text-sky-300",
  cutout: "text-sky-300",
  compositing: "text-sky-300",
  exporting: "text-sky-300",
  done: "text-emerald-300",
  error: "text-rose-300",
};

export function BatchQueue() {
  const jobs = useStore((s) => s.jobs);
  const selectedId = useStore((s) => s.selectedId);
  const selectJob = useStore((s) => s.selectJob);
  const removeJob = useStore((s) => s.removeJob);

  if (jobs.length === 0) return null;

  return (
    <div className="space-y-1">
      <div className="px-1 text-xs uppercase tracking-wider text-zinc-500">
        Queue ({jobs.length})
      </div>
      <ul className="max-h-64 space-y-1 overflow-y-auto">
        {jobs.map((j) => (
          <li
            key={j.id}
            onClick={() => selectJob(j.id)}
            className={`flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-sm ${
              selectedId === j.id ? "bg-zinc-800" : "hover:bg-zinc-800/60"
            }`}
          >
            <div className="min-w-0">
              <div className="truncate">{j.name}</div>
              <div className={`text-xs ${statusColor[j.status]}`}>
                {statusLabel[j.status]}
                {j.error ? ` — ${j.error}` : ""}
              </div>
            </div>
            <button
              className="ml-2 text-zinc-500 hover:text-rose-300"
              onClick={(e) => {
                e.stopPropagation();
                removeJob(j.id);
              }}
              aria-label="Remove"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
