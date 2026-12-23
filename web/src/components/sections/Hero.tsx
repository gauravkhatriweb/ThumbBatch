import Link from "next/link"
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Download,
  Lock,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandMark } from "@/components/ui/BrandMark"

const HERO_PREVIEW_CARDS = [
  {
    id: "v1",
    title: "How Neural Nets Actually Learn",
    res: "1280×720",
    fallback: false,
    selected: true,
    accent: "from-sky-500/25 via-indigo-500/20 to-zinc-900",
    tag: "HD",
    shape: "grid",
  },
  {
    id: "v2",
    title: "Linear Algebra in 14 Minutes",
    res: "1280×720",
    fallback: false,
    selected: true,
    accent: "from-amber-500/25 via-orange-500/15 to-zinc-900",
    tag: "HD",
    shape: "bars",
  },
  {
    id: "v3",
    title: "Designing Crisp Dark Interfaces",
    res: "↳ 640×480",
    fallback: true,
    selected: true,
    accent: "from-emerald-500/25 via-teal-500/15 to-zinc-900",
    tag: "SD",
    shape: "cards",
  },
  {
    id: "v4",
    title: "Camera Rig Breakdown (2026)",
    res: "1280×720",
    fallback: false,
    selected: true,
    accent: "from-rose-500/25 via-red-500/15 to-zinc-900",
    tag: "HD",
    shape: "lens",
  },
  {
    id: "v5",
    title: "Inside Chrome Manifest V3",
    res: "1280×720",
    fallback: false,
    selected: false,
    accent: "from-violet-500/25 via-purple-500/15 to-zinc-900",
    tag: "HD",
    shape: "nodes",
  },
  {
    id: "v6",
    title: "Archive Upload (Legacy 4:3)",
    res: "↳ 480×360",
    fallback: true,
    selected: true,
    accent: "from-zinc-500/25 via-neutral-600/20 to-zinc-900",
    tag: "HQ",
    shape: "wave",
  },
]

const YOUTUBE_FEED_THUMBS = [
  { title: "How Neural Nets Actually Learn", meta: "1.4M views · 3 weeks ago", duration: "18:42", tone: "from-sky-900/50 to-zinc-900" },
  { title: "Linear Algebra in 14 Minutes", meta: "890K views · 1 month ago", duration: "14:09", tone: "from-amber-900/45 to-zinc-900" },
  { title: "Designing Crisp Dark Interfaces", meta: "412K views · 2 months ago", duration: "11:26", tone: "from-emerald-900/45 to-zinc-900" },
  { title: "Camera Rig Breakdown (2026)", meta: "305K views · 3 months ago", duration: "09:54", tone: "from-rose-900/45 to-zinc-900" },
  { title: "Inside Chrome Manifest V3", meta: "198K views · 4 months ago", duration: "16:15", tone: "from-violet-900/45 to-zinc-900" },
  { title: "Archive Upload (Legacy 4:3)", meta: "62K views · 5 years ago", duration: "04:18", tone: "from-zinc-800/70 to-zinc-950" },
]

export function Hero() {
  return (
    <section className="relative pt-28 pb-20 sm:pt-32 sm:pb-24 px-4 sm:px-6 lg:px-8 overflow-hidden">
      {/* Subtle architectural background grid & restrained top spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 surface-grid [mask-image:radial-gradient(ellipse_70%_50%_at_50%_0%,#000_60%,transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[720px] h-[340px] rounded-full bg-[#DC2626]/[0.08] blur-[110px]"
      />

      <div className="relative max-w-6xl mx-auto">
        {/* Centered Header */}
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/12 bg-white/[0.03] text-[11px] sm:text-xs font-medium text-muted-foreground mb-6 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
            <span>Open-Source Chrome Extension · Manifest V3 · MIT</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[62px] font-extrabold tracking-[-0.035em] leading-[1.06] text-balance text-foreground">
            Download YouTube thumbnails in bulk.{" "}
            <span className="text-muted-foreground">Fast, simple, and privately.</span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed text-balance">
            Scan entire YouTube channels with automatic infinite scrolling, pick verified resolutions
            and output formats (JPG, PNG, WebP), and export clean ZIP archives directly in Chrome —
            with zero backend, no account, and no 50-video cap.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button size="lg" asChild className="w-full sm:w-auto h-12 px-6 text-[15px]">
              <Link href="#install">
                <Download className="w-4 h-4" aria-hidden="true" />
                Install ThumbBatch
              </Link>
            </Button>

            <Button size="lg" variant="outline" asChild className="w-full sm:w-auto h-12 px-6 text-[15px]">
              <Link
                href="https://github.com/gauravkhatriweb/ThumbBatch"
                target="_blank"
                rel="noopener noreferrer"
              >
                View on GitHub
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </Button>

            <Button size="lg" variant="ghost" asChild className="w-full sm:w-auto h-12 px-5 text-[15px]">
              <Link href="#how-it-works">
                See How It Works
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          {/* Factual trust strip */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              100% local processing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
              No account or tracking
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
              Free forever · Open-source build
            </span>
          </div>
        </div>

        {/* Realistic Product Preview: Chrome Browser + YouTube Channel + ThumbBatch Persistent Side Panel */}
        <div className="mt-14 sm:mt-16">
          <div
            aria-label="Preview of ThumbBatch Chrome Side Panel scanning a YouTube channel"
            className="rounded-2xl border border-white/12 bg-[#0D0D10] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85)] overflow-hidden"
          >
            {/* Chrome Window Chrome */}
            <div className="h-11 px-4 border-b border-border bg-[#131317] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 shrink-0">
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
              </div>

              <div className="flex-1 max-w-md mx-auto">
                <div className="h-7 px-3 rounded-md bg-[#0A0A0D] border border-white/8 flex items-center justify-center gap-2 text-[11px] font-mono text-muted-foreground truncate">
                  <Lock className="w-3 h-3 text-emerald-400/80 shrink-0" aria-hidden="true" />
                  <span className="truncate">youtube.com/@StudioCraft/videos</span>
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-2 shrink-0">
                <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/[0.06] border border-white/10 text-[11px] font-medium text-foreground">
                  <BrandMark size="sm" className="w-4 h-4 text-[7px] rounded-[3px]" />
                  <span>Side Panel</span>
                </div>
              </div>
            </div>

            {/* Split Workspace: YouTube Channel (Left) + Real ThumbBatch Side Panel (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Simulated YouTube Channel Page (Left 7 cols) */}
              <div className="hidden lg:flex lg:col-span-7 flex-col bg-[#0A0A0C] border-r border-border p-5">
                {/* Channel Banner & Header */}
                <div className="flex items-center gap-3.5 pb-4 border-b border-white/[0.07]">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-zinc-700 to-zinc-900 border border-white/10 flex items-center justify-center font-bold text-sm text-white shrink-0">
                    SC
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-foreground">StudioCraft</span>
                      <span className="text-[11px] text-muted-foreground font-mono">@StudioCraft</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      255 videos · Design, filmmaking &amp; engineering breakdowns
                    </p>
                  </div>
                  <div className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#DC2626]/12 border border-[#DC2626]/30 text-[11px] font-medium text-[#F87171]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] animate-scan-pulse" />
                    Auto-scrolling feed
                  </div>
                </div>

                {/* YouTube Channel Tabs */}
                <div className="flex items-center gap-5 text-xs font-semibold pt-3 pb-3 border-b border-white/[0.06] text-muted-foreground">
                  <span>Home</span>
                  <span className="text-foreground border-b-2 border-foreground pb-2.5 -mb-3">Videos</span>
                  <span>Shorts</span>
                  <span>Live</span>
                  <span>Playlists</span>
                </div>

                {/* YouTube 3x2 Video Grid */}
                <div className="grid grid-cols-3 gap-3 pt-4 flex-1">
                  {YOUTUBE_FEED_THUMBS.map((vid) => (
                    <div key={vid.title} className="space-y-1.5">
                      <div
                        className={`relative aspect-video rounded-lg bg-gradient-to-br ${vid.tone} border border-white/[0.07] overflow-hidden p-2.5 flex flex-col justify-between`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="w-5 h-5 rounded-full bg-black/40 border border-white/10 flex items-center justify-center">
                            <Play className="w-2.5 h-2.5 text-white/80 fill-white/80" aria-hidden="true" />
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-mono text-white">
                            {vid.duration}
                          </span>
                        </div>
                        <div className="space-y-1">
                          <div className="h-1.5 w-3/4 rounded-full bg-white/25" />
                          <div className="h-1 w-1/2 rounded-full bg-white/15" />
                        </div>
                      </div>
                      <p className="text-[11px] font-medium text-foreground/90 leading-snug line-clamp-1">
                        {vid.title}
                      </p>
                      <p className="text-[10px] text-muted-foreground">{vid.meta}</p>
                    </div>
                  ))}
                </div>

                {/* Bottom scroll continuation indicator */}
                <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Virtualized feed active · Deduplicating discovered IDs</span>
                  <span className="font-mono text-zinc-400">0 duplicate fetches</span>
                </div>
              </div>

              {/* Faithfully Recreated ThumbBatch Persistent Side Panel (Right 5 cols, full width on mobile/tablet) */}
              <div className="lg:col-span-5 bg-[#0F0F12] flex flex-col">
                {/* Side Panel Header */}
                <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BrandMark size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground truncate">StudioCraft</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        @StudioCraft · All Tabs (Videos)
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-semibold shrink-0">
                    End of feed reached
                  </span>
                </div>

                {/* Target Pills + Controls */}
                <div className="px-4 py-3 border-b border-border space-y-2.5">
                  <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#16161A] border border-border text-[11px] font-semibold">
                    <span className="py-1 rounded-md text-center text-muted-foreground">Videos</span>
                    <span className="py-1 rounded-md text-center text-muted-foreground">Shorts</span>
                    <span className="py-1 rounded-md text-center text-muted-foreground">Live</span>
                    <span className="py-1 rounded-md text-center bg-foreground text-background">All Tabs</span>
                  </div>

                  {/* Telemetry Grid */}
                  <div className="grid grid-cols-4 gap-1.5 text-center">
                    <div className="rounded-md bg-[#16161A] border border-border py-1.5 px-1">
                      <span className="block text-[9px] text-muted-foreground">Discovered</span>
                      <span className="text-xs font-bold tabular-nums text-foreground">255</span>
                    </div>
                    <div className="rounded-md bg-[#16161A] border border-border py-1.5 px-1">
                      <span className="block text-[9px] text-muted-foreground">Loaded</span>
                      <span className="text-xs font-bold tabular-nums text-emerald-400">251</span>
                    </div>
                    <div className="rounded-md bg-[#16161A] border border-border py-1.5 px-1">
                      <span className="block text-[9px] text-muted-foreground">Unavailable</span>
                      <span className="text-xs font-bold tabular-nums text-amber-400">4</span>
                    </div>
                    <div className="rounded-md bg-[#16161A] border border-border py-1.5 px-1">
                      <span className="block text-[9px] text-muted-foreground">Selected</span>
                      <span className="text-xs font-bold tabular-nums text-foreground">251</span>
                    </div>
                  </div>
                </div>

                {/* Virtualized 2-Column Thumbnail Grid Snapshot */}
                <div className="p-3.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5 flex-1">
                  {HERO_PREVIEW_CARDS.map((card) => (
                    <div
                      key={card.id}
                      className={`rounded-lg border overflow-hidden bg-[#16161A] ${
                        card.selected ? "border-[#DC2626]" : "border-border opacity-55"
                      }`}
                    >
                      <div className={`relative aspect-video bg-gradient-to-br ${card.accent} p-2 flex flex-col justify-between`}>
                        <div className="flex items-start justify-between">
                          <span className="px-1.5 py-0.5 rounded bg-black/55 text-[8px] font-bold tracking-wider uppercase text-white/85">
                            {card.tag}
                          </span>
                          {/* Selection checkmark matching actual extension */}
                          <span
                            className={`w-4 h-4 rounded-[4px] flex items-center justify-center border ${
                              card.selected
                                ? "bg-[#DC2626] border-[#DC2626] text-white"
                                : "bg-black/45 border-white/70 text-transparent"
                            }`}
                          >
                            <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                          </span>
                        </div>

                        <div className="flex items-end justify-between gap-2">
                          <div className="space-y-1 flex-1">
                            <div className="h-1 w-2/3 rounded-full bg-white/30" />
                            <div className="h-1 w-1/3 rounded-full bg-white/15" />
                          </div>
                          {/* Honest verified pixel badge */}
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold text-white shrink-0 ${
                              card.fallback ? "bg-amber-600/95" : "bg-black/80"
                            }`}
                          >
                            {card.res}
                          </span>
                        </div>
                      </div>
                      <p className="px-2 py-1.5 text-[10px] font-medium text-foreground/90 truncate">
                        {card.title}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Sticky Export Footer Mirroring Real Side Panel */}
                <div className="px-4 py-3 border-t border-border bg-[#0C0C0F] space-y-2.5">
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div className="col-span-2 rounded-md border border-border bg-[#151519] px-2.5 py-1.5 flex items-center justify-between">
                      <span className="text-muted-foreground text-[10px]">Quality</span>
                      <span className="font-semibold text-foreground">Best Available</span>
                    </div>
                    <div className="rounded-md border border-border bg-[#151519] px-2.5 py-1.5 flex items-center justify-between">
                      <span className="text-muted-foreground text-[10px]">Fmt</span>
                      <span className="font-semibold text-foreground">JPG</span>
                    </div>
                  </div>

                  {/* Progress strip */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                      <span>243 native · 8 require fallback · ZipPassThrough</span>
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                        <Pause className="w-2.5 h-2.5 hidden" aria-hidden="true" />
                        Ready
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                      <div className="h-full w-full rounded-full bg-emerald-500" />
                    </div>
                  </div>

                  <Link
                    href="#showcase"
                    className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-lg bg-foreground text-background text-xs font-bold hover:bg-neutral-200 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download 251 thumbnails — Best Available</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-3 text-center text-xs text-muted-foreground">
            Interface preview based on the ThumbBatch v2 Chrome Side Panel.{" "}
            <Link href="#showcase" className="text-foreground underline underline-offset-4 hover:opacity-80">
              Try the interactive channel simulation below &darr;
            </Link>
          </p>
        </div>
      </div>
    </section>
  )
}
