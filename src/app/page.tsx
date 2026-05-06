import Link from "next/link";

export default function LandingPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-zinc-950 text-zinc-100">
      {/* Ambient gradient backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-40 top-[-10%] h-[600px] w-[600px] rounded-full bg-violet-600/30 blur-[120px]" />
        <div className="absolute -right-40 top-[20%] h-[500px] w-[500px] rounded-full bg-fuchsia-500/20 blur-[120px]" />
        <div className="absolute bottom-[-20%] left-[20%] h-[500px] w-[500px] rounded-full bg-sky-500/20 blur-[140px]" />
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.6) 1px, transparent 0)",
            backgroundSize: "32px 32px",
          }}
        />
      </div>

      {/* Top nav */}
      <nav className="relative z-10 flex items-center justify-between px-8 py-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-base font-bold text-white shadow-lg shadow-violet-500/30">
            E
          </div>
          <div className="text-base font-semibold tracking-tight">
            Ecom Photomeister
          </div>
        </div>
        <Link
          href="/app"
          className="hidden rounded-full border border-zinc-700/60 bg-zinc-900/40 px-5 py-2 text-sm text-zinc-200 backdrop-blur-sm transition hover:border-zinc-600 hover:bg-zinc-800/60 sm:inline-block"
        >
          Open App
        </Link>
      </nav>

      {/* Hero */}
      <section className="relative z-10 flex min-h-[calc(100vh-88px)] flex-col items-center justify-center px-6 pb-16 text-center">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-xs font-medium text-violet-200 backdrop-blur-sm">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-violet-400" />
          </span>
          AI-powered product photo studio
        </div>

        <h1 className="mx-auto max-w-4xl bg-gradient-to-br from-white via-zinc-100 to-zinc-400 bg-clip-text text-5xl font-semibold leading-[1.05] tracking-tight text-transparent sm:text-6xl md:text-7xl">
          The future of
          <br />
          product photography.
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg">
          Drop a photo. Get a clean, square, studio-grade product shot in seconds.
          Auto cutout, auto color, batch export — all running locally in your browser.
        </p>

        <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row">
          <Link
            href="/app"
            className="group relative inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-8 py-3.5 text-sm font-semibold text-white shadow-xl shadow-violet-500/40 transition hover:shadow-violet-500/60 hover:scale-[1.02]"
          >
            <span>Open App</span>
            <svg
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              viewBox="0 0 16 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M3.5 8H12.5M12.5 8L8.5 4M12.5 8L8.5 12"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
          <a
            href="#features"
            className="text-sm text-zinc-400 transition hover:text-zinc-200"
          >
            Learn more ↓
          </a>
        </div>

        {/* Feature pills */}
        <div
          id="features"
          className="mx-auto mt-20 grid max-w-4xl grid-cols-1 gap-3 sm:grid-cols-3"
        >
          <FeatureCard
            title="Auto cutout"
            desc="Background removed in one click."
          />
          <FeatureCard
            title="Auto color"
            desc="Exposure, tone & vibrance balanced for you."
          />
          <FeatureCard
            title="Batch export"
            desc="Multiple sizes, formats, ZIP — done."
          />
        </div>

        <div className="mt-16 text-xs text-zinc-600">
          Runs in your browser. Your photos never leave your device.
        </div>
      </section>
    </main>
  );
}

function FeatureCard({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5 text-left backdrop-blur-sm transition hover:border-zinc-700 hover:bg-zinc-900/60">
      <div className="text-sm font-semibold text-zinc-100">{title}</div>
      <div className="mt-1 text-xs leading-relaxed text-zinc-400">{desc}</div>
    </div>
  );
}
