"use client"

import { useState } from "react"
import { Check, FolderArchive, Layers, Sparkles } from "lucide-react"
import { Reveal, SpotlightCard } from "@/components/motion/MotionPrimitives"

const QUALITY_TIERS = [
  { id: "best", label: "Best Available", dims: "1280×720+", tag: "Auto" },
  { id: "hd", label: "HD", dims: "1280×720", tag: "16:9" },
  { id: "sd", label: "SD", dims: "640×480", tag: "4:3" },
  { id: "standard", label: "Standard", dims: "480×360", tag: "Fast" },
] as const

const OUTPUT_FORMATS = ["Original", "JPG", "PNG", "WebP"] as const

const DECK_TILES = [
  { id: "01", badge: "1280×720", kind: "VIDEO", selected: true, accent: "from-crimson/35 to-burgundy/15" },
  { id: "02", badge: "1280×720", kind: "VIDEO", selected: true, accent: "from-ivory/15 to-charcoal/40" },
  { id: "03", badge: "640×480", kind: "SHORT", selected: true, accent: "from-burgundy/40 to-jet/60" },
  { id: "04", badge: "1280×720", kind: "LIVE", selected: true, accent: "from-crimson/25 to-charcoal/50" },
  { id: "05", badge: "1280×720", kind: "VIDEO", selected: false, accent: "from-charcoal/60 to-jet/80" },
  { id: "06", badge: "1280×720", kind: "VIDEO", selected: true, accent: "from-burgundy/30 to-charcoal/40" },
] as const

const ARCHIVE_FILES = [
  { idx: "001", name: "Studio_Lighting_Guide", ext: ".jpg", res: "1280×720" },
  { idx: "002", name: "Channel_Trailer_Cut", ext: ".jpg", res: "1280×720" },
  { idx: "003", name: "Live_Session_Recap", ext: ".webp", res: "1280×720" },
] as const

export function Benefits() {
  const [selectedTier, setSelectedTier] = useState<(typeof QUALITY_TIERS)[number]["id"]>("best")
  const [selectedFormat, setSelectedFormat] = useState<(typeof OUTPUT_FORMATS)[number]>("Original")
  const [activeTiles, setActiveTiles] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(DECK_TILES.map((t) => [t.id, t.selected]))
  )

  const selectedTileCount = Object.values(activeTiles).filter(Boolean).length
  const activeTierObj = QUALITY_TIERS.find((t) => t.id === selectedTier) ?? QUALITY_TIERS[0]

  const toggleTile = (id: string) => {
    setActiveTiles((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <section id="benefits" className="relative py-28 sm:py-36 px-4 sm:px-6 max-w-5xl mx-auto">
      {/* Section Header */}
      <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14 sm:mb-16">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground mb-4">
            01 — 03
          </p>
          <h2 className="text-3xl sm:text-5xl font-semibold tracking-[-0.035em] leading-[1.06] text-ivory text-balance">
            Three things, done{" "}
            <span className="font-editorial text-[1.12em] tracking-[-0.01em] text-ivory">
              exceptionally
            </span>{" "}
            well.
          </h2>
        </div>

        <p className="text-sm sm:text-[15px] text-muted-foreground max-w-xs leading-relaxed">
          Built to handle one video or an entire channel with the same crisp precision.
        </p>
      </Reveal>

      {/* Elevated Interactive Editorial Bento — Bold & Powerful Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 01 — Collect in Bulk (Interactive Multi-Tab Thumbnail Deck) */}
        <Reveal delayMs={60} className="lg:col-span-7">
          <SpotlightCard className="group h-full p-7 sm:p-9 flex flex-col justify-between overflow-hidden">
            {/* Crimson Red top hairline */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-crimson to-transparent"
            />

            {/* Card Top Bar */}
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2.5">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-crimson text-ivory font-mono text-[11px] font-medium tracking-[0.14em] shadow-[0_6px_18px_-4px_rgba(181,18,42,0.7)]">
                  01
                </span>
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                  Videos · Shorts · Live
                </span>
              </div>

              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ivory/85 px-2.5 py-1 rounded-full bg-jet/80 border border-charcoal">
                <Layers className="w-3 h-3 text-crimson" aria-hidden="true" />
                <span>{selectedTileCount} / 6 selected</span>
              </span>
            </div>

            {/* Tactile Thumbnail Deck Feature Sculpture */}
            <div
              className="my-8 p-3.5 sm:p-4 rounded-xl bg-jet/90 border border-charcoal/85 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.95)]"
              role="group"
              aria-label="Interactive thumbnail selection preview"
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {DECK_TILES.map((tile) => {
                  const isSelected = activeTiles[tile.id]
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() => toggleTile(tile.id)}
                      aria-pressed={isSelected}
                      aria-label={`Toggle sample thumbnail ${tile.id} (${tile.kind})`}
                      className={`relative aspect-video rounded-lg overflow-hidden border text-left transition-all duration-300 cursor-pointer bg-gradient-to-br ${tile.accent} ${
                        isSelected
                          ? "border-crimson shadow-[0_0_0_1px_rgba(181,18,42,0.4),0_10px_22px_-12px_rgba(181,18,42,0.7)] scale-[1.01]"
                          : "border-charcoal/80 opacity-45 hover:opacity-80"
                      }`}
                    >
                      {/* Abstract minimalist graphic composition inside each frame */}
                      <div aria-hidden="true" className="absolute inset-0 p-2 flex flex-col justify-between">
                        <div className="flex items-start justify-between">
                          <span className="px-1.5 py-0.5 rounded bg-jet/80 border border-ivory/10 font-mono text-[8.5px] font-semibold tracking-wider text-ivory/85">
                            {tile.kind}
                          </span>
                          <span
                            className={`w-4 h-4 rounded-[4px] flex items-center justify-center border transition-colors ${
                              isSelected
                                ? "bg-crimson border-crimson text-ivory"
                                : "bg-jet/70 border-ivory/40 text-transparent"
                            }`}
                          >
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        </div>

                        <div className="flex items-end justify-between gap-2">
                          <div className="space-y-1 flex-1">
                            <span className="block h-1.5 w-3/4 rounded-full bg-ivory/45" />
                            <span className="block h-1 w-1/2 rounded-full bg-ivory/20" />
                          </div>
                          <span className="px-1.5 py-0.5 rounded bg-jet/85 font-mono text-[8.5px] text-ivory/90 tabular-nums">
                            {tile.badge}
                          </span>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Bottom Feature Copy */}
            <div>
              <h3 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-ivory mb-2.5">
                Collect in bulk
              </h3>
              <p className="text-[15px] text-muted-foreground leading-relaxed max-w-lg">
                Scan an entire YouTube channel or any page, filter by Videos, Shorts, or Live,
                and pick only the thumbnails you want.
              </p>
            </div>
          </SpotlightCard>
        </Reveal>

        {/* 02 — Choose Image Quality (Interactive Quality & Format Studio) */}
        <Reveal delayMs={140} className="lg:col-span-5">
          <SpotlightCard className="h-full p-7 sm:p-9 flex flex-col justify-between overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-ivory/25 to-transparent"
            />

            {/* Top Meta */}
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-medium tracking-[0.16em] text-muted-foreground">
                02
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ivory/85 px-2.5 py-1 rounded-full bg-jet/80 border border-charcoal">
                <Sparkles className="w-3 h-3 text-crimson" aria-hidden="true" />
                <span>
                  {activeTierObj.dims} · {selectedFormat}
                </span>
              </span>
            </div>

            {/* Interactive Resolution Ladder + Format Pills */}
            <div className="my-8 space-y-3">
              <div
                className="rounded-xl bg-jet/90 border border-charcoal/85 p-2 space-y-1"
                role="radiogroup"
                aria-label="Preview quality tiers"
              >
                {QUALITY_TIERS.map((tier) => {
                  const active = selectedTier === tier.id
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSelectedTier(tier.id)}
                      className={`w-full px-3 py-2 rounded-lg flex items-center justify-between text-xs transition-all cursor-pointer ${
                        active
                          ? "bg-burgundy/45 border border-crimson/70 text-ivory shadow-[0_6px_18px_-8px_rgba(181,18,42,0.85)]"
                          : "border border-transparent text-muted-foreground hover:text-ivory hover:bg-charcoal/40"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        <span
                          className={`w-1.5 h-1.5 rounded-full transition-colors ${
                            active ? "bg-crimson shadow-[0_0_8px_#B5122A]" : "bg-charcoal"
                          }`}
                          aria-hidden="true"
                        />
                        <span>{tier.label}</span>
                      </span>
                      <span className="font-mono text-[11px] tabular-nums opacity-85">
                        {tier.dims}
                      </span>
                    </button>
                  )
                })}
              </div>

              {/* Format Selector Bar */}
              <div
                className="grid grid-cols-4 gap-1.5 p-1 rounded-lg bg-jet/90 border border-charcoal/85"
                role="radiogroup"
                aria-label="Preview output formats"
              >
                {OUTPUT_FORMATS.map((fmt) => {
                  const active = selectedFormat === fmt
                  return (
                    <button
                      key={fmt}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSelectedFormat(fmt)}
                      className={`py-1.5 rounded-md font-mono text-[11px] font-medium transition-all cursor-pointer ${
                        active
                          ? "bg-ivory text-jet shadow-sm"
                          : "text-muted-foreground hover:text-ivory hover:bg-charcoal/45"
                      }`}
                    >
                      {fmt}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Bottom Copy */}
            <div>
              <h3 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-ivory mb-2.5">
                Choose image quality
              </h3>
              <p className="text-[15px] text-muted-foreground leading-relaxed">
                Pick verified resolutions and convert cleanly to JPG, PNG, or WebP with automatic
                fallback when a size isn&apos;t available.
              </p>
            </div>
          </SpotlightCard>
        </Reveal>

        {/* 03 — Download Together (Full-Width Architectural Archive Pipeline) */}
        <Reveal delayMs={210} className="lg:col-span-12">
          <SpotlightCard className="group p-7 sm:p-10 overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-burgundy to-transparent"
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left Editorial Copy */}
              <div className="lg:col-span-5">
                <span className="block font-mono text-xs font-medium tracking-[0.16em] text-muted-foreground mb-4">
                  03
                </span>
                <h3 className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-ivory mb-3">
                  Download together
                </h3>
                <p className="text-[15px] text-muted-foreground leading-relaxed">
                  Every selected thumbnail is cleanly named, paired with an organized{" "}
                  <code className="font-mono text-xs text-ivory/90 bg-jet px-1.5 py-0.5 rounded border border-charcoal">
                    index.csv
                  </code>{" "}
                  manifest, and packaged locally into a ready-to-use ZIP archive.
                </p>
              </div>

              {/* Right Architectural Archive Pipeline Visual */}
              <div className="lg:col-span-7">
                <div className="rounded-xl bg-jet/90 border border-charcoal/85 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  {/* Left: Cleanly Named File Queue */}
                  <div className="sm:col-span-7 space-y-2">
                    {ARCHIVE_FILES.map((file) => (
                      <div
                        key={file.idx}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#181818] border border-charcoal/75 transition-transform duration-300 group-hover:translate-x-0.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono text-[10px] text-crimson font-semibold">
                            {file.idx}
                          </span>
                          <span className="font-mono text-[11.5px] text-ivory/90 truncate">
                            {file.name}
                            <span className="text-muted-foreground">{file.ext}</span>
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-muted-foreground shrink-0 tabular-nums">
                          {file.res}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Right: Local ZIP Capsule */}
                  <div className="sm:col-span-5 flex flex-col items-center justify-center text-center p-4 rounded-xl bg-gradient-to-b from-burgundy/35 to-[#161214] border border-crimson/55 shadow-[0_14px_34px_-14px_rgba(181,18,42,0.65)] transition-all duration-300 group-hover:border-crimson">
                    <span className="w-11 h-11 rounded-xl bg-crimson text-ivory flex items-center justify-center shadow-[0_10px_24px_-6px_rgba(181,18,42,0.85)] mb-3">
                      <FolderArchive className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-ivory tracking-tight">
                      Thumbnails.zip
                    </span>
                    <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ivory/70">
                      + index.csv · Local
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </SpotlightCard>
        </Reveal>
      </div>
    </section>
  )
}
