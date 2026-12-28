import { Reveal, SpotlightCard } from "@/components/motion/MotionPrimitives"

export function Benefits() {
  return (
    <section id="benefits" className="relative py-28 sm:py-36 px-4 sm:px-6 max-w-5xl mx-auto">
      <Reveal className="max-w-2xl mb-14 sm:mb-16">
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
      </Reveal>

      {/* Asymmetric Architectural Grid — Charcoal Monoliths with Crimson & Burgundy Accents */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* 01 — Featured Lead Card */}
        <Reveal delayMs={60} className="lg:col-span-7">
          <SpotlightCard className="h-full p-8 sm:p-10 flex flex-col justify-between min-h-[260px] overflow-hidden">
            {/* Crimson Red top hairline accent */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-crimson to-transparent"
            />
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-crimson text-ivory font-mono text-[11px] font-medium tracking-[0.14em] shadow-[0_6px_18px_-4px_rgba(181,18,42,0.7)]">
                01
              </span>
              <span
                className="w-1.5 h-1.5 rounded-full bg-crimson shadow-[0_0_10px_rgba(181,18,42,0.9)]"
                aria-hidden="true"
              />
            </div>

            <div className="mt-12">
              <h3 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-ivory mb-3">
                Collect in bulk
              </h3>
              <p className="text-[15px] sm:text-base text-muted-foreground leading-relaxed max-w-md">
                Gather thumbnails across a YouTube channel or page without saving them one by one.
              </p>
            </div>
          </SpotlightCard>
        </Reveal>

        {/* 02 — Secondary Companion Card */}
        <Reveal delayMs={140} className="lg:col-span-5">
          <SpotlightCard className="h-full p-8 sm:p-10 flex flex-col justify-between min-h-[260px] overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-ivory/25 to-transparent"
            />
            <span className="font-mono text-xs font-medium tracking-[0.16em] text-muted-foreground">
              02
            </span>

            <div className="mt-12">
              <h3 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-ivory mb-3">
                Choose image quality
              </h3>
              <p className="text-[15px] sm:text-base text-muted-foreground leading-relaxed">
                Pick the resolution and format (JPG, PNG, or WebP) that work best for your project.
              </p>
            </div>
          </SpotlightCard>
        </Reveal>

        {/* 03 — Full-Width Horizontal Architectural Closer */}
        <Reveal delayMs={210} className="lg:col-span-12">
          <SpotlightCard className="p-8 sm:p-10 overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-burgundy/80 to-transparent"
            />
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-end">
              <div className="md:col-span-5">
                <span className="block font-mono text-xs font-medium tracking-[0.16em] text-muted-foreground mb-5">
                  03
                </span>
                <h3 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-ivory">
                  Download together
                </h3>
              </div>
              <div className="md:col-span-7">
                <p className="text-[15px] sm:text-base text-muted-foreground leading-relaxed max-w-xl">
                  Keep every selected thumbnail cleanly named and organized inside a single
                  ready-to-use ZIP archive.
                </p>
              </div>
            </div>
          </SpotlightCard>
        </Reveal>
      </div>
    </section>
  )
}
