import Link from "next/link"
import { ArrowUpRight, CheckCircle2, Download, FolderOpen, Puzzle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandMark } from "@/components/ui/BrandMark"
import { InstallCopyCommand } from "@/components/sections/InstallCopyCommand"

const INSTALL_STEPS = [
  {
    number: "01",
    title: "Download or clone the repository",
    description:
      "Grab the latest open-source ZIP archive from GitHub or run git clone locally.",
  },
  {
    number: "02",
    title: "Open Chrome Extensions",
    code: "chrome://extensions/",
    description: "Paste this URL into a new Chrome tab (also works in Brave, Edge, and Arc).",
  },
  {
    number: "03",
    title: "Enable Developer mode",
    description: "Toggle Developer mode on in the top-right corner of the extensions page.",
  },
  {
    number: "04",
    title: "Click “Load unpacked” and select /src",
    description:
      "Choose the src/ directory inside the downloaded ThumbBatch folder (where manifest.json lives).",
  },
  {
    number: "05",
    title: "Pin ThumbBatch to your toolbar",
    description:
      "Open the Chrome puzzle menu, pin ThumbBatch, and click it on any YouTube video or channel.",
  },
]

export function Install() {
  return (
    <section id="install" className="py-24 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      <div className="max-w-2xl mb-12">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#F87171] mb-3">
          Installation
        </p>
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-balance">
          Install the open-source Chrome build in under a minute.
        </h2>
        <p className="mt-4 text-base text-muted-foreground leading-relaxed">
          ThumbBatch is currently distributed directly as an inspectable open-source build via
          GitHub (Chrome Web Store listing is not live yet). No build step required — load the{" "}
          <code className="font-mono text-sm text-foreground">src/</code> folder directly.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Actionable Install Methods + Numbered Steps */}
        <div className="lg:col-span-7 space-y-4">
          {/* Quick Download & Git Clone Bar */}
          <div className="rounded-2xl border border-white/12 bg-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <Button size="lg" asChild className="flex-1 h-11">
                <Link
                  href="https://github.com/gauravkhatriweb/ThumbBatch/archive/refs/heads/main.zip"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  Download ZIP from GitHub
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild className="h-11">
                <Link
                  href="https://github.com/gauravkhatriweb/ThumbBatch"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open Repository
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Or clone via Git
              </p>
              <InstallCopyCommand command="git clone https://github.com/gauravkhatriweb/ThumbBatch.git" />
            </div>
          </div>

          {/* 5 Numbered Steps */}
          <ol className="space-y-3">
            {INSTALL_STEPS.map((step) => (
              <li
                key={step.number}
                className="flex gap-4 p-4 rounded-xl border border-border bg-card"
              >
                <span className="font-mono text-xs font-bold text-muted-foreground pt-0.5 w-6 shrink-0">
                  {step.number}
                </span>
                <div className="space-y-1 min-w-0">
                  <h3 className="text-sm font-bold text-foreground">{step.title}</h3>
                  {step.code && (
                    <code className="inline-block text-xs bg-white/[0.06] border border-border px-2 py-0.5 rounded font-mono text-zinc-200">
                      {step.code}
                    </code>
                  )}
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* Right: Clean Chrome Extensions Visual Guide */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-white/12 bg-[#101014] overflow-hidden shadow-2xl">
            <div className="h-10 border-b border-border flex items-center px-4 gap-2 bg-[#0B0B0E]">
              <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
              <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
              <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
              <div className="ml-3 flex-1 bg-[#16161B] rounded text-[11px] text-center text-muted-foreground px-2 py-1 font-mono border border-border">
                chrome://extensions/
              </div>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
                <span className="text-sm font-semibold text-foreground">Extensions</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Developer mode</span>
                  <span className="w-8 h-4 rounded-full bg-[#DC2626] flex items-center justify-end pr-0.5">
                    <span className="w-3 h-3 rounded-full bg-white" />
                  </span>
                </div>
              </div>

              {/* Load unpacked button callout */}
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-foreground text-background text-xs font-semibold">
                  <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  Load unpacked
                </span>
                <span className="text-xs font-mono text-muted-foreground">&rarr; ThumbBatch/src</span>
              </div>

              {/* Installed Extension Card */}
              <div className="rounded-xl border border-white/12 bg-[#16161B] p-4 flex gap-3.5 items-start">
                <BrandMark size="lg" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-sm text-foreground">ThumbBatch</p>
                    <span className="text-[11px] font-mono text-muted-foreground">v2.0.0</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    Full-channel &amp; bulk YouTube thumbnail extractor with quality selection and
                    local ZIP packaging.
                  </p>
                  <div className="flex items-center gap-2 mt-3">
                    <span className="px-2 py-0.5 rounded bg-white/[0.06] border border-border text-[11px] text-muted-foreground">
                      Details
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white/[0.06] border border-border text-[11px] text-muted-foreground">
                      Errors: 0
                    </span>
                  </div>
                </div>
              </div>

              {/* Ready confirmation */}
              <div className="rounded-xl bg-emerald-500/[0.08] border border-emerald-500/25 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Loaded and ready. Pin ThumbBatch from the toolbar puzzle menu.</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 flex items-start gap-3 text-xs text-muted-foreground">
            <Puzzle className="w-4 h-4 text-zinc-300 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong className="text-foreground">Compatible browsers:</strong> Works in Google
              Chrome and Chromium-based browsers supporting Manifest V3 Side Panel and Offscreen
              Documents (Chrome 116+, Brave, Edge, Arc).
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
