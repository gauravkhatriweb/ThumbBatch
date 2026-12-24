import { Reveal, SpotlightCard } from "@/components/motion/MotionPrimitives"

export function Benefits() {
  return (
    <section id="benefits" className="relative py-28 sm:py-36 px-4 sm:px-6 max-w-5xl mx-auto">
      <Reveal className="max-w-2xl mb-14 sm:mb-16">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground mb-4">
          01 — 03
        </p>
        <h2 className="text-3xl sm:text-5xl font-semibold tracking-[-0.035em] leading-[1.06] text-foreground text-balance">
          Three things, done{" "}
          <span className="font-editorial text-[1.12em] tracking-[-0.01em]">
            exceptionally
          </span>{" "}
          well.
        </h2>
      </Reveal>

      {/* Asymmetric Architectural Grid — Distinct Proportions, Restraint & Depth */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* 01 — Featured Lead Card */}
        <Reveal delayMs={60} className="lg:col-span-7">
          <SpotlightCard className="h-full p-8 sm:p-10 flex flex-col justify-between min-h-[260px] overflow-hidden">
            {/* Subtle top coral hairline accent */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-[#E5484D]/60 to-transparent"
            />
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs tracking-[0.16em] text-[#E5484D]">01</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D]/80" aria-hidden="true" />
            </div>

            <div className="mt-12">
              <h3 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-foreground mb-3">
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
          <SpotlightCard className="h-full p-8 sm:p-10 flex flex-col justify-between min-h-[260px]">
            <span className="font-mono text-xs tracking-[0.16em] text-muted-foreground">02</span>

            <div className="mt-12">
              <h3 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-foreground mb-3">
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
          <SpotlightCard className="p-8 sm:p-10">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-end">
              <div className="md:col-span-5">
                <span className="block font-mono text-xs tracking-[0.16em] text-muted-foreground mb-5">
                  03
                </span>
                <h3 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.03em] text-foreground">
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
