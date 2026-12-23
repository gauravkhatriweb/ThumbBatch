import {
  ArrowRight,
  Microscope,
  Palette,
  Video,
  X,
  Check,
} from "lucide-react"

const STEPS = [
  {
    number: "01",
    title: "Open any YouTube video or channel",
    description:
      "Browse a single video, channel tab (Videos, Shorts, Live), search results, or playlist. ThumbBatch detects the page context automatically.",
  },
  {
    number: "02",
    title: "Scan, filter, and choose quality",
    description:
      "Click Scan Entire Channel to auto-scroll the full feed in the Side Panel, filter by content type or title, and pick your preferred resolution and format.",
  },
  {
    number: "03",
    title: "Export locally — single or ZIP",
    description:
      "Save or copy a single thumbnail immediately, or package hundreds of verified thumbnails with an index.csv manifest into a clean local ZIP archive.",
  },
]

const AUDIENCES = [
  {
    icon: Video,
    title: "YouTube Creators",
    description:
      "Audit channel packaging across hundreds of uploads, study visual consistency, and pull clean inspiration without ad-riddled web downloaders.",
  },
  {
    icon: Palette,
    title: "Thumbnail Designers",
    description:
      "Drag verified high-resolution assets straight into Figma, Photoshop, or moodboards, or export uniform PNG and WebP reference libraries.",
  },
  {
    icon: Microscope,
    title: "Researchers & Archivists",
    description:
      "Collect structured datasets of Videos, Shorts, and Live streams complete with video IDs, titles, verified resolutions, and CSV metadata.",
  },
]

export function HowItWorks() {
  return (
    <section id="how-it-works" className="py-24 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-12">
      {/* Main 3-Step Workflow Card */}
      <div className="rounded-3xl border border-white/12 bg-card p-6 sm:p-10 lg:p-14">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#F87171] mb-3">
            How it works
          </p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-balance">
            Three steps instead of nine tabs and sketchy websites.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {STEPS.map((step, i) => (
            <div
              key={step.number}
              className="relative rounded-2xl border border-border bg-[#0C0C0F] p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-5">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-white/12 bg-white/[0.04] font-mono text-xs font-bold text-foreground">
                    {step.number}
                  </span>
                  {i < STEPS.length - 1 && (
                    <ArrowRight
                      className="hidden md:block w-4 h-4 text-muted-foreground/50"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <h3 className="text-base font-bold text-foreground mb-2">{step.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{step.description}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Compact Comparison Bar (replaces the old 900px vertical OldWay sprawl) */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border bg-[#0A0A0D] p-4 flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-white/[0.05] border border-border flex items-center justify-center shrink-0 mt-0.5">
              <X className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">
                Manual workflow
              </p>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Copy each video URL one by one, paste into ad-heavy downloader sites, guess if HD
                exists, rename cryptic <code className="font-mono text-xs text-zinc-300">maxresdefault.jpg</code> files, and repeat 200 times.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.04] p-4 flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300 mb-1">
                With ThumbBatch
              </p>
              <p className="text-sm text-foreground/90 leading-relaxed">
                Click <strong>Scan Entire Channel</strong>, pick your quality &amp; format, and
                download one organized ZIP with readable titles and verified dimensions — without leaving YouTube.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Audience / Use Cases Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {AUDIENCES.map((item) => (
          <div
            key={item.title}
            className="rounded-2xl border border-border bg-card p-6 hover:border-white/20 transition-colors"
          >
            <div className="w-9 h-9 rounded-lg bg-white/[0.04] border border-border flex items-center justify-center text-zinc-200 mb-4">
              <item.icon className="w-4 h-4" aria-hidden="true" />
            </div>
            <h3 className="text-base font-bold text-foreground mb-1.5">{item.title}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{item.description}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
