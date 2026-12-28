import Link from "next/link"
import { ArrowRight, ArrowUpRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ParallaxAura } from "@/components/motion/MotionPrimitives"

export function Hero() {
  return (
    <section
      className="relative min-h-[86svh] flex flex-col justify-center pt-32 pb-20 sm:pt-40 sm:pb-28 px-4 sm:px-6 overflow-hidden"
      style={{
        background:
          "linear-gradient(180deg, #111111 0%, #171113 56%, #111111 100%)",
      }}
    >
      {/* Bold & Powerful Atmospheric Layered Composition */}
      <ParallaxAura speed={0.18} className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Dramatic zenith Crimson Red & Burgundy stage illumination */}
        <div
          className="animate-ambient-orbit absolute -top-44 left-1/2 w-[800px] h-[470px] rounded-full blur-[135px]"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(181, 18, 42, 0.30) 0%, rgba(128, 0, 32, 0.20) 42%, transparent 74%)",
          }}
        />
        {/* Subtle Warm Ivory & Charcoal sculptural off-axis counter-glow */}
        <div
          className="hidden sm:block absolute top-[35%] left-1/2 -translate-x-1/2 w-[920px] h-[360px] rounded-full blur-[150px]"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(245, 240, 230, 0.055) 0%, rgba(52, 52, 52, 0.14) 48%, transparent 74%)",
          }}
        />
      </ParallaxAura>

      {/* Whisper-fine Charcoal architectural frame hairlines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-full max-w-5xl mx-auto border-x border-charcoal/50"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none hidden md:block absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[680px] h-[680px] rounded-full border border-charcoal/45"
      />

      {/* Centered Editorial Stage */}
      <div className="relative max-w-4xl mx-auto w-full text-center">
        {/* FREE · OPEN SOURCE Badge */}
        <div
          className="animate-hero-fade inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full border border-charcoal bg-[#1A1A1A]/85 mb-9 shadow-[0_1px_0_0_rgba(245,240,230,0.07)_inset]"
          style={{ animationDelay: "40ms" }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full bg-crimson shadow-[0_0_10px_rgba(181,18,42,0.95)] animate-dot-pulse"
            aria-hidden="true"
          />
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-ivory/90">
            Free · Open Source
          </span>
        </div>

        {/* Staggered Masked Editorial Display Headline */}
        <h1 className="text-[44px] sm:text-7xl lg:text-[86px] font-semibold tracking-[-0.045em] leading-[0.98] text-ivory text-balance">
          <span className="hero-mask">
            <span className="animate-hero-line" style={{ animationDelay: "110ms" }}>
              Your thumbnails.
            </span>
          </span>
          <span className="hero-mask mt-1 sm:mt-2">
            <span className="animate-hero-line" style={{ animationDelay: "220ms" }}>
              All in{" "}
              <span className="font-editorial text-[1.09em] tracking-[-0.015em] text-ivory drop-shadow-[0_0_32px_rgba(181,18,42,0.36)]">
                one place.
              </span>
            </span>
          </span>
        </h1>

        {/* Concise Supporting Copy */}
        <p
          className="animate-hero-fade mt-8 text-base sm:text-xl text-muted-foreground max-w-xl mx-auto leading-relaxed font-normal text-balance"
          style={{ animationDelay: "360ms" }}
        >
          Collect and download YouTube thumbnails effortlessly. Free, simple, and open source.
        </p>

        {/* Bold & Powerful CTAs */}
        <div
          className="animate-hero-fade mt-11 flex flex-col sm:flex-row items-center justify-center gap-3.5"
          style={{ animationDelay: "480ms" }}
        >
          <Button size="lg" asChild className="group w-full sm:w-auto font-semibold px-8">
            <Link href="#install">
              <span>Get ThumbBatch</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </Button>

          <Button size="lg" variant="outline" asChild className="group w-full sm:w-auto px-7">
            <Link
              href="https://github.com/gauravkhatriweb/ThumbBatch"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>Explore on GitHub</span>
              <ArrowUpRight
                className="w-4 h-4 text-muted-foreground transition-transform duration-300 group-hover:text-ivory group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </Link>
          </Button>
        </div>

        {/* Sculptural Crimson-Burgundy Horizon Filament & Calm Value Whispers */}
        <div
          className="animate-hero-fade mt-20 sm:mt-28 max-w-2xl mx-auto"
          style={{ animationDelay: "620ms" }}
        >
          <div className="relative h-px w-full overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-charcoal to-transparent" />
            <div
              className="animate-horizon-breathe absolute inset-y-0 left-1/2 -translate-x-1/2 w-64"
              style={{
                background:
                  "linear-gradient(90deg, transparent, rgba(128, 0, 32, 0.85), rgba(181, 18, 42, 0.95), rgba(245, 240, 230, 0.95), rgba(181, 18, 42, 0.95), rgba(128, 0, 32, 0.85), transparent)",
              }}
            />
          </div>

          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-y-2 sm:gap-x-8 text-xs tracking-wide text-muted-foreground">
            <span>Bulk collection</span>
            <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-crimson/70" aria-hidden="true" />
            <span>Flexible image quality</span>
            <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-crimson/70" aria-hidden="true" />
            <span>One clean download</span>
          </div>
        </div>
      </div>
    </section>
  )
}
