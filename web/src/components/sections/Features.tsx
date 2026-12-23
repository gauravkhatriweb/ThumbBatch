import {
  ClipboardCopy,
  Filter,
  Gauge,
  Layers,
  Package,
  SlidersHorizontal,
} from "lucide-react"

const FEATURES = [
  {
    icon: Layers,
    eyebrow: "Full-Channel Scanning",
    title: "Automatic infinite scrolling with no 50-video cap",
    description:
      "Open any YouTube channel and launch the persistent Chrome Side Panel. ThumbBatch continuously scrolls the dynamic feed, deduplicates discovered IDs, and pauses or resumes without losing your selections.",
    highlight: true,
    meta: "Side Panel · Pause / Resume / Stop",
  },
  {
    icon: SlidersHorizontal,
    eyebrow: "Verified Quality & Formats",
    title: "Real pixel verification across JPG, PNG, and WebP",
    description:
      "Choose Best Available, Maximum Quality, HD (1280×720+), SD (640×480), or Standard (480×360). ThumbBatch inspects actual binary image headers, rejects 120×90 placeholders, and converts formats cleanly without renaming extensions.",
    highlight: true,
    meta: "5 Quality Presets · Optional Fallback",
  },
  {
    icon: Package,
    eyebrow: "Streaming Local ZIP",
    title: "Fast archives with readable filenames and index.csv",
    description:
      "Bulk exports stream directly into fflate ZipPassThrough (STORE mode) inside an MV3 Offscreen Document so pre-compressed JPEGs aren't wasted on DEFLATE CPU, complete with Unicode-safe names and an index.csv manifest.",
    meta: "Multi-part auto-split (250 files / 128 MB)",
  },
  {
    icon: ClipboardCopy,
    eyebrow: "Single Video Mode",
    title: "One click or keyboard shortcut on any watch page",
    description:
      "Press Enter to download or Cmd/Ctrl+C to copy a verified PNG thumbnail plus an HTML-escaped link straight to your clipboard. Drag any preview directly onto your desktop, Figma, or notes.",
    meta: "Watch · Shorts · Live · Embed · youtu.be",
  },
  {
    icon: Filter,
    eyebrow: "Clean Organization",
    title: "Separate Videos, Shorts, and Live streams",
    description:
      "Scan a single tab or queue All Tabs without accidentally mixing content types. Filter by content type, search by video title or ID, and Shift-click ranges with full keyboard grid navigation.",
    meta: "Title Search · Shift-Click Range",
  },
  {
    icon: Gauge,
    eyebrow: "Resilient Performance",
    title: "Built for hundreds of thumbnails without freezing",
    description:
      "A 64 MB single-fetch cache prevents downloading scanned thumbnails twice, adaptive concurrency backs off on YouTube 429 limits, a virtualized grid keeps DOM nodes constant, and closing the popup never aborts a ZIP export.",
    meta: "Zero duplicate fetches · MV3 Recovery",
  },
]

export function Features() {
  return (
    <section id="features" className="py-24 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      <div className="max-w-2xl mb-14">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#F87171] mb-3">
          Capabilities
        </p>
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-balance">
          Built for real channel workflows, not one-off screenshots.
        </h2>
        <p className="mt-4 text-base text-muted-foreground leading-relaxed">
          Every detail in ThumbBatch is engineered around speed, truthful image verification, and
          local execution inside Chrome Manifest V3.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {FEATURES.map((feature) => (
          <article
            key={feature.title}
            className={`group relative flex flex-col justify-between p-6 sm:p-7 rounded-2xl border transition-colors ${
              feature.highlight
                ? "border-white/15 bg-gradient-to-b from-white/[0.04] to-card hover:border-white/25"
                : "border-border bg-card hover:border-white/20"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-3 mb-5">
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center ${
                    feature.highlight
                      ? "bg-[#DC2626]/12 border-[#DC2626]/30 text-[#F87171]"
                      : "bg-white/[0.04] border-border text-zinc-300"
                  }`}
                >
                  <feature.icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {feature.eyebrow}
                </span>
              </div>

              <h3 className="text-lg font-bold tracking-tight text-foreground leading-snug mb-2.5">
                {feature.title}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {feature.description}
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-border/80">
              <span className="text-xs font-mono text-zinc-400">{feature.meta}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
