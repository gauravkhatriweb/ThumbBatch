"use client"

import { useEffect, useRef } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { BrandMark } from "@/components/ui/BrandMark"

/**
 * Signature GSAP + ScrollTrigger horizontal editorial text-flow.
 * One continuous single-line typographic ribbon punctuated by custom inline SVG
 * curves and functional ThumbBatch glyphs, bathed in the Bold & Powerful palette.
 */
export function StoryFlow() {
  const sectionRef = useRef<HTMLElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const trackRef = useRef<HTMLParagraphElement | null>(null)
  const progressBarRef = useRef<HTMLDivElement | null>(null)
  const auraRef = useRef<HTMLDivElement | null>(null)
  const scrollCueRef = useRef<HTMLSpanElement | null>(null)

  useEffect(() => {
    const section = sectionRef.current
    const stage = stageRef.current
    const track = trackRef.current
    if (!section || !stage || !track) return

    gsap.registerPlugin(ScrollTrigger)

    let cancelled = false
    let resizeRaf = 0

    const mm = gsap.matchMedia()

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const getScrollDistance = () => {
        const distance = track.scrollWidth - stage.clientWidth
        return Math.max(0, distance)
      }

      const getEndDistance = () => {
        const distance = getScrollDistance()
        const paceMultiplier = window.innerWidth < 768 ? 0.92 : 1.08
        return Math.max(360, Math.round(distance * paceMultiplier))
      }

      // Main continuous horizontal glide linked smoothly to vertical scroll
      const horizontalTween = gsap.to(track, {
        x: () => -getScrollDistance(),
        ease: "none",
        scrollTrigger: {
          trigger: stage,
          pin: true,
          scrub: 1.05,
          start: "center center",
          end: () => `+=${getEndDistance()}`,
          invalidateOnRefresh: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            if (progressBarRef.current) {
              progressBarRef.current.style.transform = `scaleX(${self.progress.toFixed(4)})`
            }
          },
        },
      })

      // Subtle counter-parallax Crimson & Burgundy atmospheric light drift
      if (auraRef.current) {
        gsap.fromTo(
          auraRef.current,
          { xPercent: -18 },
          {
            xPercent: 22,
            ease: "none",
            scrollTrigger: {
              trigger: stage,
              start: "center center",
              end: () => `+=${getEndDistance()}`,
              scrub: 1.25,
              invalidateOnRefresh: true,
            },
          }
        )
      }

      // Quiet scroll cue dissolves smoothly as horizontal flow begins
      if (scrollCueRef.current) {
        gsap.to(scrollCueRef.current, {
          opacity: 0,
          x: -10,
          ease: "none",
          scrollTrigger: {
            trigger: stage,
            start: "center center",
            end: () => `+=${Math.round(getEndDistance() * 0.14)}`,
            scrub: 0.4,
            invalidateOnRefresh: true,
          },
        })
      }

      // Inline SVG calligraphic curve draw-ons synchronized to horizontal travel
      const drawPaths = track.querySelectorAll<SVGPathElement>(".story-draw-path")
      const lastDrawIndex = drawPaths.length - 1
      drawPaths.forEach((path, index) => {
        const length = path.getTotalLength()
        if (!length) return
        gsap.set(path, {
          strokeDasharray: length,
          strokeDashoffset: length,
        })

        const glyph = path.closest(".story-glyph") || path
        const isLast = index === lastDrawIndex
        gsap.to(path, {
          strokeDashoffset: 0,
          ease: "none",
          scrollTrigger: {
            trigger: glyph,
            containerAnimation: horizontalTween,
            start: index === 0 ? "left 98%" : isLast ? "left 94%" : "left 90%",
            end: index === 0 ? "left 52%" : isLast ? "left 64%" : "left 46%",
            scrub: 0.55,
          },
        })
      })

      // Subtle graphic icon awakenings as each punctuation glyph crosses the center stage
      const iconAccents = track.querySelectorAll<HTMLElement>(".story-icon-accent")
      iconAccents.forEach((el, index) => {
        gsap.fromTo(
          el,
          { opacity: 0.35, scale: 0.86, rotate: index % 2 === 0 ? -7 : 7 },
          {
            opacity: 1,
            scale: 1,
            rotate: 0,
            ease: "none",
            scrollTrigger: {
              trigger: el,
              containerAnimation: horizontalTween,
              start: "left 92%",
              end: "left 54%",
              scrub: 0.55,
            },
          }
        )
      })
    })

    // Recalculate exact horizontal width once web fonts finish loading
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) ScrollTrigger.refresh()
      })
    }

    const resizeObserver = new ResizeObserver(() => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf)
      resizeRaf = requestAnimationFrame(() => {
        if (!cancelled) ScrollTrigger.refresh()
      })
    })
    resizeObserver.observe(stage)

    return () => {
      cancelled = true
      if (resizeRaf) cancelAnimationFrame(resizeRaf)
      resizeObserver.disconnect()
      mm.revert()
    }
  }, [])

  return (
    <section
      ref={sectionRef}
      aria-label="ThumbBatch editorial story"
      className="relative bg-jet border-y border-charcoal/70"
    >
      {/* Pinned Viewport Stage */}
      <div
        ref={stageRef}
        className="story-stage relative h-[74svh] sm:h-[82svh] min-h-[460px] max-h-[820px] w-full flex flex-col justify-between overflow-hidden bg-jet"
      >
        {/* Subtle Burgundy & Crimson Drifting Stage Illumination */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div
            ref={auraRef}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[780px] sm:w-[1040px] h-[340px] sm:h-[440px] rounded-full blur-[135px] opacity-85"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(181, 18, 42, 0.24) 0%, rgba(128, 0, 32, 0.16) 44%, transparent 74%)",
            }}
          />
          {/* Whisper-fine horizontal architectural center guide */}
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-charcoal/45 to-transparent" />
        </div>

        {/* Minimal Editorial Top Rail */}
        <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-12 sm:pt-14 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2.5">
            <span
              className="w-1.5 h-1.5 rounded-full bg-crimson shadow-[0_0_8px_rgba(181,18,42,0.85)]"
              aria-hidden="true"
            />
            <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              The Flow
            </span>
          </div>

          <span
            ref={scrollCueRef}
            className="story-scroll-cue inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground"
            aria-hidden="true"
          >
            <span>Scroll to read</span>
            <svg
              width="20"
              height="10"
              viewBox="0 0 20 10"
              fill="none"
              className="text-crimson"
            >
              <path
                d="M1 5H18M18 5L14 1.5M18 5L14 8.5"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </div>

        {/* Continuous Single-Line Horizontal Text-Flow Track */}
        <div className="relative z-10 flex-1 flex items-center w-full overflow-hidden">
          {/* Soft Left & Right Edge Vignettes for Seamless Continuity */}
          <div
            aria-hidden="true"
            className="story-edge-mask pointer-events-none absolute inset-y-0 left-0 z-20 w-6 sm:w-14 lg:w-20 bg-gradient-to-r from-jet via-jet/55 to-transparent"
          />
          <div
            aria-hidden="true"
            className="story-edge-mask pointer-events-none absolute inset-y-0 right-0 z-20 w-6 sm:w-14 lg:w-20 bg-gradient-to-l from-jet via-jet/55 to-transparent"
          />

          <p
            ref={trackRef}
            className="story-track m-0 flex flex-nowrap items-center w-max pl-[8vw] sm:pl-[12vw] pr-[10vw] sm:pr-[16vw] gap-7 sm:gap-11 lg:gap-14 will-change-transform"
          >
            {/* Phrase 1 */}
            <span className="inline-flex items-baseline whitespace-nowrap text-[clamp(2.35rem,6.6vw,6.15rem)] font-semibold tracking-[-0.042em] leading-[1.04] text-ivory">
              <span>Every YouTube video has a&nbsp;</span>
              <span className="font-editorial text-[1.13em] tracking-[-0.015em] text-ivory drop-shadow-[0_0_26px_rgba(181,18,42,0.34)]">
                story.
              </span>
              <span className="sr-only"> </span>
            </span>

            {/* Visual Punctuation 1: Calligraphic Ribbon Curve + Crimson Spark */}
            <span
              aria-hidden="true"
              className="story-glyph inline-flex items-center shrink-0 select-none"
            >
              <svg
                className="w-24 sm:w-36 lg:w-44 h-12 sm:h-16 overflow-visible"
                viewBox="0 0 180 64"
                fill="none"
              >
                <path
                  d="M4 44 C42 44, 54 14, 90 32 C126 50, 140 20, 176 20"
                  stroke="#343434"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
                <path
                  className="story-draw-path"
                  d="M4 44 C42 44, 54 14, 90 32 C126 50, 140 20, 176 20"
                  stroke="#B5122A"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <g className="story-icon-accent origin-center" style={{ transformBox: "fill-box" }}>
                  <path
                    d="M90 21 L94.5 29.5 L103 32 L94.5 34.5 L90 43 L85.5 34.5 L77 32 L85.5 29.5 Z"
                    fill="#F5F0E6"
                    stroke="#800020"
                    strokeWidth="1"
                  />
                </g>
              </svg>
            </span>

            {/* Phrase 2 */}
            <span className="inline-flex items-baseline whitespace-nowrap text-[clamp(2.35rem,6.6vw,6.15rem)] tracking-[-0.04em] leading-[1.04]">
              <span className="font-normal text-muted-foreground">Discover its&nbsp;</span>
              <span className="font-semibold text-ivory">thumbnails.</span>
              <span className="sr-only"> </span>
            </span>

            {/* Visual Punctuation 2: Architectural 16:9 Thumbnail Frame + Sweeping Curve */}
            <span
              aria-hidden="true"
              className="story-glyph inline-flex items-center gap-3 sm:gap-5 shrink-0 select-none"
            >
              <span className="story-icon-accent inline-flex items-center justify-center w-12 h-9 sm:w-16 sm:h-11 rounded-xl border border-charcoal bg-[#1A1A1A] shadow-[0_10px_28px_-10px_rgba(181,18,42,0.5)]">
                <svg
                  className="w-7 h-5 sm:w-9 sm:h-6"
                  viewBox="0 0 36 24"
                  fill="none"
                >
                  <path
                    d="M2 7V4.5C2 3.12 3.12 2 4.5 2H8M28 2H31.5C32.88 2 34 3.12 34 4.5V7M34 17V19.5C34 20.88 32.88 22 31.5 22H28M8 22H4.5C3.12 22 2 20.88 2 19.5V17"
                    stroke="#F5F0E6"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <polygon points="15,8 23,12 15,16" fill="#B5122A" />
                </svg>
              </span>
              <svg
                className="w-16 sm:w-24 lg:w-32 h-10 sm:h-14 overflow-visible"
                viewBox="0 0 128 56"
                fill="none"
              >
                <path
                  d="M2 36 Q42 8, 76 28 T126 20"
                  stroke="#343434"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path
                  className="story-draw-path"
                  d="M2 36 Q42 8, 76 28 T126 20"
                  stroke="#F5F0E6"
                  strokeOpacity="0.82"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </span>

            {/* Phrase 3 */}
            <span className="inline-flex items-baseline whitespace-nowrap text-[clamp(2.35rem,6.6vw,6.15rem)] font-semibold tracking-[-0.042em] leading-[1.04] text-ivory">
              <span>Explore available&nbsp;</span>
              <span className="relative inline-block font-editorial text-[1.13em] tracking-[-0.015em] text-ivory">
                qualities.
                <svg
                  aria-hidden="true"
                  className="story-glyph pointer-events-none absolute -bottom-2 sm:-bottom-3 left-0 w-full h-4 sm:h-5 overflow-visible"
                  viewBox="0 0 260 22"
                  preserveAspectRatio="none"
                  fill="none"
                >
                  <path
                    d="M2 16 C68 5, 178 4, 258 13"
                    stroke="#343434"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    className="story-draw-path"
                    d="M2 16 C68 5, 178 4, 258 13"
                    stroke="#B5122A"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <span className="sr-only"> </span>
            </span>

            {/* Visual Punctuation 3: Stepped Resolution Arcs (Visualizing Quality Tiers) */}
            <span
              aria-hidden="true"
              className="story-glyph inline-flex items-center shrink-0 select-none"
            >
              <svg
                className="w-20 sm:w-28 lg:w-36 h-14 sm:h-16 overflow-visible"
                viewBox="0 0 144 64"
                fill="none"
              >
                <g className="story-icon-accent origin-center" style={{ transformBox: "fill-box" }}>
                  <circle cx="24" cy="32" r="4.5" fill="#B5122A" />
                  <path
                    d="M36 22 A14 14 0 0 1 36 42"
                    stroke="#800020"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M46 15 A23 23 0 0 1 46 49"
                    stroke="#B5122A"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M57 9 A32 32 0 0 1 57 55"
                    stroke="#F5F0E6"
                    strokeOpacity="0.85"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </g>
                <path
                  d="M74 32 C94 32, 106 18, 140 24"
                  stroke="#343434"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path
                  className="story-draw-path"
                  d="M74 32 C94 32, 106 18, 140 24"
                  stroke="#800020"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </span>

            {/* Phrase 4 */}
            <span className="inline-flex items-baseline whitespace-nowrap text-[clamp(2.35rem,6.6vw,6.15rem)] tracking-[-0.04em] leading-[1.04]">
              <span className="font-normal text-muted-foreground">Choose your&nbsp;</span>
              <span className="font-semibold text-ivory">favorites.</span>
              <span className="sr-only"> </span>
            </span>

            {/* Visual Punctuation 4: Signature ThumbBatch Crimson Selection Checkmark + Curve */}
            <span
              aria-hidden="true"
              className="story-glyph inline-flex items-center gap-3 sm:gap-5 shrink-0 select-none"
            >
              <span className="story-icon-accent inline-flex items-center justify-center w-10 h-10 sm:w-13 sm:h-13 rounded-2xl bg-crimson border border-ivory/25 shadow-[0_12px_30px_-8px_rgba(181,18,42,0.8)]">
                <svg
                  className="w-5 h-5 sm:w-6 sm:h-6 text-ivory"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M5.5 12.5L10 17L18.5 7.5"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <svg
                className="w-18 sm:w-28 lg:w-36 h-12 sm:h-14 overflow-visible"
                viewBox="0 0 140 56"
                fill="none"
              >
                <path
                  d="M2 28 C34 46, 68 10, 102 28 C116 35, 128 32, 138 26"
                  stroke="#343434"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path
                  className="story-draw-path"
                  d="M2 28 C34 46, 68 10, 102 28 C116 35, 128 32, 138 26"
                  stroke="#B5122A"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </span>

            {/* Phrase 5 */}
            <span className="inline-flex items-baseline whitespace-nowrap text-[clamp(2.35rem,6.6vw,6.15rem)] font-semibold tracking-[-0.042em] leading-[1.04] text-ivory">
              <span>Download them&nbsp;</span>
              <span className="font-editorial text-[1.14em] tracking-[-0.015em] text-ivory">
                all
              </span>
              <span className="text-crimson">.</span>
              <span className="sr-only"> </span>
            </span>

            {/* Visual Punctuation 5: Flowing Curve into Geometric Download Mark */}
            <span
              aria-hidden="true"
              className="story-glyph inline-flex items-center gap-3 sm:gap-5 shrink-0 select-none"
            >
              <svg
                className="w-20 sm:w-32 lg:w-40 h-12 sm:h-16 overflow-visible"
                viewBox="0 0 160 64"
                fill="none"
              >
                <path
                  d="M4 22 C46 22, 68 48, 114 34 C132 28, 144 30, 156 32"
                  stroke="#343434"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <path
                  className="story-draw-path"
                  d="M4 22 C46 22, 68 48, 114 34 C132 28, 144 30, 156 32"
                  stroke="#F5F0E6"
                  strokeOpacity="0.88"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </svg>
              <span className="story-icon-accent inline-flex items-center justify-center w-11 h-11 sm:w-14 sm:h-14 rounded-full border border-crimson/55 bg-burgundy/45 shadow-[0_10px_28px_-8px_rgba(128,0,32,0.75)]">
                <svg
                  className="w-5 h-5 sm:w-6 sm:h-6 text-ivory"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M12 4.5V15.5M12 15.5L7.5 11M12 15.5L16.5 11M5 19.5H19"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </span>

            {/* Phrase 6 — Finale Brand Crescendo */}
            <span className="inline-flex items-center whitespace-nowrap text-[clamp(2.35rem,6.6vw,6.15rem)] tracking-[-0.042em] leading-[1.04]">
              <span className="font-normal text-muted-foreground">Simple, seamless, and&nbsp;</span>
              <span className="font-editorial text-[1.14em] tracking-[-0.015em] text-ivory">
                free
              </span>
              <span className="font-normal text-muted-foreground">&nbsp;with&nbsp;</span>
              <span className="inline-flex items-center gap-3 sm:gap-5 ml-1">
                <span className="story-icon-accent inline-flex items-center">
                  <BrandMark size="lg" className="sm:scale-125" />
                </span>
                <span className="relative inline-block font-semibold text-ivory">
                  ThumbBatch
                  <span className="text-crimson">.</span>
                  <svg
                    aria-hidden="true"
                    className="story-glyph pointer-events-none absolute -bottom-2.5 sm:-bottom-3.5 left-0 w-full h-4 sm:h-5 overflow-visible"
                    viewBox="0 0 320 22"
                    preserveAspectRatio="none"
                    fill="none"
                  >
                    <path
                      d="M2 15 C92 4, 212 3, 318 14"
                      stroke="#343434"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <path
                      className="story-draw-path"
                      d="M2 15 C92 4, 212 3, 318 14"
                      stroke="#B5122A"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </span>
            </span>
          </p>
        </div>

        {/* Bottom Editorial Progress Filament */}
        <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pb-8 sm:pb-10">
          <div className="relative h-[2px] w-full rounded-full bg-charcoal/70 overflow-hidden">
            <div
              ref={progressBarRef}
              className="story-progress-bar h-full w-full origin-left"
              style={{
                transform: "scaleX(0)",
                background:
                  "linear-gradient(90deg, #800020 0%, #B5122A 65%, #F5F0E6 100%)",
              }}
            />
          </div>
        </div>
      </div>
    </section>
  )
}
