import Link from "next/link"
import { Check, Download, Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandMark } from "@/components/ui/BrandMark"
import { SampleThumbArt } from "@/components/ui/SampleThumbArt"

const HERO_PANEL_ITEMS = [
  {
    title: "Camera Lenses Explained Simply",
    res: "1280×720",
    selected: true,
    art: "optics" as const,
  },
  {
    title: "Designing Clean Editorial Layouts",
    res: "1280×720",
    selected: true,
    art: "editorial" as const,
  },
  {
    title: "Warm Key Light Setup for Small Rooms",
    res: "640×480",
    selected: true,
    art: "studio" as const,
  },
  {
    title: "Sound Design Breakdown",
    res: "1280×720",
    selected: true,
    art: "waveform" as const,
  },
  {
    title: "Modern Concrete Spaces",
    res: "1280×720",
    selected: false,
    art: "architecture" as const,
  },
  {
    title: "Portrait Lighting Comparison",
    res: "1280×720",
    selected: true,
    art: "portrait" as const,
  },
]

const CHANNEL_GRID_ITEMS = [
  { title: "Camera Lenses Explained Simply", meta: "18:42", art: "optics" as const },
  { title: "Designing Clean Editorial Layouts", meta: "14:09", art: "editorial" as const },
  { title: "Warm Key Light Setup for Small Rooms", meta: "11:26", art: "studio" as const },
  { title: "Sound Design Breakdown", meta: "09:54", art: "waveform" as const },
  { title: "Modern Concrete Spaces", meta: "16:15", art: "architecture" as const },
  { title: "Portrait Lighting Comparison", meta: "12:08", art: "portrait" as const },
]

export function Hero() {
  return (
    <section className="relative pt-32 pb-20 sm:pt-40 sm:pb-28 px-4 sm:px-6 overflow-hidden">
      {/* Quiet ambient top light */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[640px] h-[300px] rounded-full bg-white/[0.035] blur-[120px]"
      />

      <div className="relative max-w-5xl mx-auto">
        {/* Centered Editorial Copy */}
        <div className="max-w-2xl mx-auto text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-5">
            Free · Open Source
          </p>

          <h1 className="text-4xl sm:text-6xl lg:text-[64px] font-bold tracking-[-0.04em] leading-[1.04] text-balance text-foreground">
            Every thumbnail.
            <br />
            One simple workflow.
          </h1>

          <p className="mt-6 text-base sm:text-lg text-muted-foreground max-w-xl mx-auto leading-relaxed text-balance">
            Collect, select, and download YouTube thumbnails in batches. Free, fast, and open
            source.
          </p>

          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button size="lg" asChild className="w-full sm:w-auto rounded-full h-11 px-7 text-sm">
              <Link href="#install">Get ThumbBatch</Link>
            </Button>

            <Button
              size="lg"
              variant="outline"
              asChild
              className="w-full sm:w-auto rounded-full h-11 px-7 text-sm"
            >
              <Link
                href="https://github.com/gauravkhatriweb/ThumbBatch"
                target="_blank"
                rel="noopener noreferrer"
              >
                Explore on GitHub
              </Link>
            </Button>
          </div>
        </div>

        {/* Visual Product Focal Point: Realistic Browser + ThumbBatch Extension Side Panel */}
        <div className="mt-16 sm:mt-20">
          <div
            aria-label="Preview of the ThumbBatch Chrome extension collecting thumbnails from a YouTube channel"
            className="rounded-2xl border border-white/[0.1] bg-[#0D0D10] shadow-[0_40px_100px_-24px_rgba(0,0,0,0.85)] overflow-hidden"
          >
            {/* Minimal Browser Top Bar */}
            <div className="h-11 px-4 border-b border-border bg-[#121216] flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
              </div>

              <div className="flex-1 max-w-sm mx-auto">
                <div className="h-7 px-3 rounded-md bg-[#09090C] border border-white/[0.07] flex items-center justify-center gap-2 text-[11px] font-mono text-muted-foreground truncate">
                  <Lock className="w-3 h-3 text-muted-foreground/70 shrink-0" aria-hidden="true" />
                  <span className="truncate">youtube.com/@StudioCraft/videos</span>
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                <BrandMark size="sm" className="w-5 h-5 text-[8px] rounded-[4px]" />
              </div>
            </div>

            {/* Browser Content Split: Channel Context (Left) + ThumbBatch Panel (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* YouTube Channel Context */}
              <div className="hidden lg:flex lg:col-span-7 flex-col bg-[#09090B] border-r border-border p-6">
                <div className="flex items-center gap-3.5 pb-5 border-b border-white/[0.06]">
                  <div className="w-11 h-11 rounded-full bg-[#18181D] border border-white/10 flex items-center justify-center text-xs font-bold text-foreground shrink-0">
                    SC
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">StudioCraft</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      @StudioCraft · Visual essays on design &amp; filmmaking
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-6 text-xs font-medium text-muted-foreground pt-3.5 pb-3 border-b border-white/[0.06]">
                  <span>Home</span>
                  <span className="text-foreground border-b-2 border-foreground pb-3 -mb-3.5">
                    Videos
                  </span>
                  <span>Shorts</span>
                  <span>Live</span>
                </div>

                <div className="grid grid-cols-3 gap-3.5 pt-5 flex-1">
                  {CHANNEL_GRID_ITEMS.map((item) => (
                    <div key={item.title} className="space-y-2">
                      <div className="relative aspect-video rounded-lg overflow-hidden border border-white/[0.07]">
                        <SampleThumbArt variant={item.art} />
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-mono text-white">
                          {item.meta}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-foreground/85 line-clamp-1">
                        {item.title}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actual Extension Interface Frame */}
              <div className="lg:col-span-5 bg-[#0F0F13] flex flex-col">
                {/* Extension Header */}
                <div className="px-4 py-3.5 border-b border-border flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BrandMark size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">StudioCraft</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        Videos · Ready to download
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-300 text-[10px] font-medium shrink-0">
                    Collected
                  </span>
                </div>

                {/* Content Tabs & Quiet Counters */}
                <div className="px-4 py-3 border-b border-border space-y-3">
                  <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#16161B] border border-border text-[11px] font-medium">
                    <span className="py-1 rounded-md text-center bg-foreground text-background">
                      Videos
                    </span>
                    <span className="py-1 rounded-md text-center text-muted-foreground">Shorts</span>
                    <span className="py-1 rounded-md text-center text-muted-foreground">Live</span>
                    <span className="py-1 rounded-md text-center text-muted-foreground">All</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-[#15151A] border border-border py-2">
                      <span className="block text-[10px] text-muted-foreground">Collected</span>
                      <span className="text-xs font-semibold tabular-nums text-foreground">148</span>
                    </div>
                    <div className="rounded-lg bg-[#15151A] border border-border py-2">
                      <span className="block text-[10px] text-muted-foreground">Ready</span>
                      <span className="text-xs font-semibold tabular-nums text-emerald-400">146</span>
                    </div>
                    <div className="rounded-lg bg-[#15151A] border border-border py-2">
                      <span className="block text-[10px] text-muted-foreground">Selected</span>
                      <span className="text-xs font-semibold tabular-nums text-foreground">145</span>
                    </div>
                  </div>
                </div>

                {/* Extension Thumbnail Grid */}
                <div className="p-3.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5 flex-1">
                  {HERO_PANEL_ITEMS.map((card) => (
                    <div
                      key={card.title}
                      className={`rounded-lg border overflow-hidden bg-[#15151A] ${
                        card.selected ? "border-[#DC2626]/80" : "border-border opacity-50"
                      }`}
                    >
                      <div className="relative aspect-video overflow-hidden">
                        <SampleThumbArt variant={card.art} />
                        <span
                          className={`absolute top-1.5 right-1.5 w-4 h-4 rounded-[4px] flex items-center justify-center border ${
                            card.selected
                              ? "bg-[#DC2626] border-[#DC2626] text-white"
                              : "bg-black/50 border-white/65 text-transparent"
                          }`}
                        >
                          <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                        </span>
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-mono text-white">
                          {card.res}
                        </span>
                      </div>
                      <p className="px-2 py-1.5 text-[10px] text-foreground/85 truncate">
                        {card.title}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Extension Download Footer */}
                <div className="px-4 py-3.5 border-t border-border bg-[#0C0C0F] space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-muted-foreground">Quality</span>
                    <span className="font-medium text-foreground">Best Available · JPG</span>
                  </div>

                  <Link
                    href="#showcase"
                    className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-lg bg-foreground text-background text-xs font-semibold hover:bg-neutral-200 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download 145 thumbnails</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
