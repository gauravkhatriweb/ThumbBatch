"use client"

import { useEffect, useRef } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

/**
 * Signature GSAP + ScrollTrigger horizontal editorial text-flow.
 * Uses the exact same inline "ThumbBatch." text element to smoothly center,
 * scale up to fill the screen, bloom into a Crimson-Ivory flash, and release into Benefits.
 */
export function StoryFlow() {
  const sectionRef = useRef<HTMLElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const trackRef = useRef<HTMLParagraphElement | null>(null)
  const finaleRef = useRef<HTMLSpanElement | null>(null)
  const guideLineRef = useRef<HTMLDivElement | null>(null)
  const topRailRef = useRef<HTMLDivElement | null>(null)
  const bottomRailRef = useRef<HTMLDivElement | null>(null)
  const progressBarRef = useRef<HTMLDivElement | null>(null)
  const auraRef = useRef<HTMLDivElement | null>(null)
  const scrollCueRef = useRef<HTMLSpanElement | null>(null)
  const portalRingRef = useRef<HTMLDivElement | null>(null)
  const portalRingOuterRef = useRef<HTMLDivElement | null>(null)
  const flashOverlayRef = useRef<HTMLDivElement | null>(null)
  const flashCoreRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const section = sectionRef.current
    const stage = stageRef.current
    const track = trackRef.current
    const finale = finaleRef.current
    if (!section || !stage || !track || !finale) return

    gsap.registerPlugin(ScrollTrigger)

    let cancelled = false
    let resizeRaf = 0

    const mm = gsap.matchMedia()

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      // Because `track` has `position: relative`, `finale.offsetLeft` & `offsetWidth`
      // always reflect the exact unscaled layout center inside `track`.
      const getCenterFinaleX = () => {
        const stageCenter = stage.clientWidth / 2
        const finaleCenter = finale.offsetLeft + finale.offsetWidth / 2
        return stageCenter - finaleCenter
      }

      // Compute a dramatic full-screen hero scale so "ThumbBatch." fills ~78% of any viewport width cleanly
      const getHeroFillScale = () => {
        const baseWidth = Math.max(120, finale.offsetWidth)
        const targetWidth = stage.clientWidth * (window.innerWidth < 640 ? 0.84 : 0.78)
        return Math.max(1.22, Math.min(2.15, targetWidth / baseWidth))
      }

      const getScrollLength = () => {
        const horizDist = Math.abs(getCenterFinaleX())
        const isMobile = window.innerWidth < 768
        const horizPace = isMobile ? 0.85 : 0.96
        const transitionBudget = isMobile ? 1650 : 2300
        return Math.max(1800, Math.round(horizDist * horizPace + transitionBudget))
      }

      const HORIZ_DURATION = 6.0
      const TOTAL_TIMELINE = 10.0

      // Clean initial states for single-element zoom & flash layers
      gsap.set(finale, {
        transformOrigin: "50% 50%",
        scale: 1,
        opacity: 1,
      })
      if (portalRingRef.current) {
        gsap.set(portalRingRef.current, { scale: 0.3, opacity: 0 })
      }
      if (portalRingOuterRef.current) {
        gsap.set(portalRingOuterRef.current, { scale: 0.22, opacity: 0 })
      }
      if (flashOverlayRef.current) {
        gsap.set(flashOverlayRef.current, { opacity: 0 })
      }
      if (flashCoreRef.current) {
        gsap.set(flashCoreRef.current, { scale: 0.1, opacity: 0 })
      }

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: stage,
          pin: true,
          scrub: 1.05,
          start: "top top",
          end: () => `+=${getScrollLength()}`,
          invalidateOnRefresh: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            if (progressBarRef.current) {
              const flowProgress = Math.min(1, self.progress / (HORIZ_DURATION / TOTAL_TIMELINE))
              progressBarRef.current.style.transform = `scaleX(${flowProgress.toFixed(4)})`
            }
          },
        },
      })

      // ─────────────────────────────────────────────────────────────────
      // ACT I (0.0 → 6.0): Continuous Horizontal Editorial Text-Flow
      // ─────────────────────────────────────────────────────────────────
      tl.to(
        track,
        {
          x: () => getCenterFinaleX(),
          ease: "none",
          duration: HORIZ_DURATION,
        },
        0
      )

      // Counter-parallax Crimson & Burgundy glow gliding behind the typography
      if (auraRef.current) {
        tl.fromTo(
          auraRef.current,
          { xPercent: -18, scale: 1, opacity: 0.82 },
          {
            xPercent: 0,
            scale: 1.1,
            opacity: 0.95,
            ease: "none",
            duration: HORIZ_DURATION,
          },
          0
        )
      }

      // Gently dissolve the scroll hint as flow starts
      if (scrollCueRef.current) {
        tl.to(
          scrollCueRef.current,
          { opacity: 0, x: -12, ease: "none", duration: 0.8 },
          0
        )
      }

      // Synchronized inline SVG calligraphic curve draw-ons along Act I
      const totalTravel = Math.max(1, Math.abs(getCenterFinaleX()))
      const stageWidth = Math.max(320, stage.clientWidth)

      const drawPaths = track.querySelectorAll<SVGPathElement>(".story-draw-path")
      drawPaths.forEach((path, index) => {
        const length = path.getTotalLength()
        if (!length) return
        gsap.set(path, {
          strokeDasharray: length,
          strokeDashoffset: length,
        })

        const glyph = (path.closest(".story-glyph") as HTMLElement | null) || path
        const glyphLeft = glyph instanceof HTMLElement ? glyph.offsetLeft : 0
        const enterTravel = Math.max(0, glyphLeft - stageWidth * 0.92)
        const centerTravel = Math.max(enterTravel + 140, glyphLeft - stageWidth * 0.48)
        const tStart =
          index === 0
            ? 0.05
            : Math.min(HORIZ_DURATION - 0.55, (enterTravel / totalTravel) * HORIZ_DURATION)
        const tEnd = Math.min(HORIZ_DURATION - 0.08, (centerTravel / totalTravel) * HORIZ_DURATION)
        const dur = Math.max(0.32, tEnd - tStart)

        tl.to(
          path,
          {
            strokeDashoffset: 0,
            ease: "none",
            duration: dur,
          },
          tStart
        )
      })

      // Subtle inline icon awakenings synchronized with horizontal scroll
      const iconAccents = track.querySelectorAll<HTMLElement>(".story-icon-accent")
      iconAccents.forEach((el, index) => {
        const elLeft = el.offsetLeft
        const enterTravel = Math.max(0, elLeft - stageWidth * 0.92)
        const centerTravel = Math.max(enterTravel + 120, elLeft - stageWidth * 0.52)
        const tStart = Math.min(
          HORIZ_DURATION - 0.45,
          (enterTravel / totalTravel) * HORIZ_DURATION
        )
        const tEnd = Math.min(HORIZ_DURATION - 0.05, (centerTravel / totalTravel) * HORIZ_DURATION)
        const dur = Math.max(0.28, tEnd - tStart)

        tl.fromTo(
          el,
          { opacity: 0.35, scale: 0.85, rotate: index % 2 === 0 ? -7 : 7 },
          {
            opacity: 1,
            scale: 1,
            rotate: 0,
            ease: "none",
            duration: dur,
          },
          tStart
        )
      })

      // ─────────────────────────────────────────────────────────────────
      // ACT II (5.45 → 7.45): SAME "ThumbBatch." Smoothly Clears Stage & Pops Big
      // ─────────────────────────────────────────────────────────────────
      const preFinaleNodes = track.querySelectorAll<HTMLElement>(".story-pre-finale")
      tl.to(
        preFinaleNodes,
        {
          opacity: 0,
          duration: 0.65,
          ease: "power2.inOut",
        },
        5.45
      )

      const chromeNodes = [topRailRef.current, bottomRailRef.current, guideLineRef.current].filter(
        Boolean
      )
      if (chromeNodes.length) {
        tl.to(
          chromeNodes,
          {
            opacity: 0,
            duration: 0.55,
            ease: "power2.inOut",
          },
          5.6
        )
      }

      // Smooth, continuous scale-up of the EXACT SAME "ThumbBatch." element to fill the screen
      tl.to(
        finale,
        {
          scale: () => getHeroFillScale(),
          ease: "power2.inOut",
          duration: 1.25,
        },
        5.9
      )

      // Subtle Crimson & Burgundy rings bloom gently around the centered wordmark
      if (portalRingRef.current && portalRingOuterRef.current) {
        tl.fromTo(
          portalRingRef.current,
          { scale: 0.32, opacity: 0 },
          { scale: 1.35, opacity: 0.78, duration: 1.2, ease: "power2.out" },
          6.05
        )
        tl.fromTo(
          portalRingOuterRef.current,
          { scale: 0.24, opacity: 0 },
          { scale: 1.78, opacity: 0.38, duration: 1.3, ease: "power2.out" },
          6.15
        )
      }

      // Deep Burgundy + Crimson radial aura swells softly behind the centered wordmark
      if (auraRef.current) {
        tl.to(
          auraRef.current,
          {
            scale: 1.75,
            opacity: 1,
            duration: 1.3,
            ease: "power2.inOut",
          },
          6.0
        )
      }

      // Deliberate breathing hold while ThumbBatch commands the full screen (7.15 → 7.55)
      tl.to(
        finale,
        {
          scale: () => getHeroFillScale() * 1.07,
          ease: "none",
          duration: 0.4,
        },
        7.15
      )

      // ─────────────────────────────────────────────────────────────────
      // ACT III (7.55 → 8.85): SAME "ThumbBatch." Surges Forward → BOOM FLASH
      // ─────────────────────────────────────────────────────────────────
      tl.to(
        finale,
        {
          scale: () => getHeroFillScale() * 6.2,
          opacity: 0,
          duration: 1.15,
          ease: "power2.in",
        },
        7.55
      )

      if (portalRingRef.current && portalRingOuterRef.current) {
        tl.to(
          [portalRingRef.current, portalRingOuterRef.current],
          {
            scale: 4.5,
            opacity: 0,
            duration: 1.0,
            ease: "power2.in",
          },
          7.6
        )
      }

      // Smooth Crimson → Warm Ivory radial boom flash
      if (flashCoreRef.current && flashOverlayRef.current) {
        tl.fromTo(
          flashCoreRef.current,
          { scale: 0.12, opacity: 0 },
          {
            scale: 2.9,
            opacity: 1,
            duration: 0.75,
            ease: "power2.in",
          },
          7.95
        )
        tl.fromTo(
          flashOverlayRef.current,
          { opacity: 0 },
          {
            opacity: 0.96,
            duration: 0.4,
            ease: "power2.inOut",
          },
          8.35
        )

        // ─────────────────────────────────────────────────────────────────
        // ACT IV (8.80 → 10.0): Smooth Flash Dissolve → Release Into Benefits
        // ─────────────────────────────────────────────────────────────────
        tl.to(
          flashOverlayRef.current,
          {
            opacity: 0,
            duration: 1.05,
            ease: "power2.out",
          },
          8.8
        )
        tl.to(
          flashCoreRef.current,
          {
            scale: 3.7,
            opacity: 0,
            duration: 1.1,
            ease: "power2.out",
          },
          8.8
        )
      }

      if (auraRef.current) {
        tl.to(
          auraRef.current,
          {
            opacity: 0.15,
            scale: 1.2,
            duration: 1.05,
            ease: "power2.out",
          },
          8.85
        )
      }
    })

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
      className="relative bg-jet border-t border-charcoal/70"
    >
      {/* Full-Viewport Pinned Cinema Stage (True 50% / 50% Centering) */}
      <div
        ref={stageRef}
        className="story-stage relative h-[100svh] min-h-[540px] w-full overflow-hidden bg-jet"
      >
        {/* Burgundy & Crimson Drifting Atmospheric Illumination */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div
            ref={auraRef}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[780px] sm:w-[1060px] h-[360px] sm:h-[480px] rounded-full blur-[135px] opacity-85"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(181, 18, 42, 0.28) 0%, rgba(128, 0, 32, 0.18) 44%, transparent 74%)",
            }}
          />
          {/* Whisper-fine horizontal center guide (fades out cleanly before zoom) */}
          <div
            ref={guideLineRef}
            className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-gradient-to-r from-transparent via-charcoal/45 to-transparent"
          />
        </div>

        {/* Expanding Kinetic Crimson & Burgundy Shockwave Rings (Exact 50/50 Center) */}
        <div
          aria-hidden="true"
          className="story-portal-layer pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden"
        >
          <div
            ref={portalRingOuterRef}
            className="absolute w-[340px] h-[340px] sm:w-[560px] sm:h-[560px] rounded-full border border-burgundy/65 will-change-transform"
          />
          <div
            ref={portalRingRef}
            className="absolute w-[240px] h-[240px] sm:w-[400px] sm:h-[400px] rounded-full border border-crimson/80 shadow-[0_0_90px_-10px_rgba(181,18,42,0.7)] will-change-transform"
          />
        </div>

        {/* Overlaid Editorial Top Rail (Does NOT push text off vertical center!) */}
        <div
          ref={topRailRef}
          className="story-top-rail absolute top-0 inset-x-0 z-20 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-24 sm:pt-28 flex items-center justify-between gap-4 pointer-events-none"
        >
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

        {/* True Vertically-Centered Single-Line Horizontal Text-Flow Track */}
        <div className="story-track-wrap absolute inset-0 z-20 flex items-center w-full">
          {/* Soft Left & Right Edge Vignettes */}
          <div
            aria-hidden="true"
            className="story-edge-mask pointer-events-none absolute inset-y-0 left-0 z-30 w-6 sm:w-14 lg:w-20 bg-gradient-to-r from-jet via-jet/55 to-transparent"
          />
          <div
            aria-hidden="true"
            className="story-edge-mask pointer-events-none absolute inset-y-0 right-0 z-30 w-6 sm:w-14 lg:w-20 bg-gradient-to-l from-jet via-jet/55 to-transparent"
          />

          <p
            ref={trackRef}
            className="story-track relative m-0 flex flex-nowrap items-center w-max pl-[8vw] sm:pl-[12vw] pr-[50vw] gap-7 sm:gap-11 lg:gap-14 will-change-transform"
          >
            {/* Phrase 1 */}
            <span className="story-pre-finale inline-flex items-baseline whitespace-nowrap text-[clamp(2.35rem,6.6vw,6.15rem)] font-semibold tracking-[-0.042em] leading-[1.04] text-ivory">
              <span>Every YouTube video has a&nbsp;</span>
              <span className="font-editorial text-[1.13em] tracking-[-0.015em] text-ivory drop-shadow-[0_0_26px_rgba(181,18,42,0.34)]">
                story.
              </span>
              <span className="sr-only"> </span>
            </span>

            {/* Visual Punctuation 1: Calligraphic Ribbon Curve + Crimson Spark */}
            <span
              aria-hidden="true"
              className="story-pre-finale story-glyph inline-flex items-center shrink-0 select-none"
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
            <span className="story-pre-finale inline-flex items-baseline whitespace-nowrap text-[clamp(2.35rem,6.6vw,6.15rem)] tracking-[-0.04em] leading-[1.04]">
              <span className="font-normal text-muted-foreground">Discover its&nbsp;</span>
              <span className="font-semibold text-ivory">thumbnails.</span>
              <span className="sr-only"> </span>
            </span>

            {/* Visual Punctuation 2: Architectural 16:9 Thumbnail Frame + Sweeping Curve */}
            <span
              aria-hidden="true"
              className="story-pre-finale story-glyph inline-flex items-center gap-3 sm:gap-5 shrink-0 select-none"
            >
              <span className="story-icon-accent inline-flex items-center justify-center w-12 h-9 sm:w-16 sm:h-11 rounded-xl border border-charcoal bg-[#1A1A1A] shadow-[0_10px_28px_-10px_rgba(181,18,42,0.5)]">
                <svg className="w-7 h-5 sm:w-9 sm:h-6" viewBox="0 0 36 24" fill="none">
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
            <span className="story-pre-finale inline-flex items-baseline whitespace-nowrap text-[clamp(2.35rem,6.6vw,6.15rem)] font-semibold tracking-[-0.042em] leading-[1.04] text-ivory">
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

            {/* Visual Punctuation 3: Stepped Resolution Arcs */}
            <span
              aria-hidden="true"
              className="story-pre-finale story-glyph inline-flex items-center shrink-0 select-none"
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
            <span className="story-pre-finale inline-flex items-baseline whitespace-nowrap text-[clamp(2.35rem,6.6vw,6.15rem)] tracking-[-0.04em] leading-[1.04]">
              <span className="font-normal text-muted-foreground">Choose your&nbsp;</span>
              <span className="font-semibold text-ivory">favorites.</span>
              <span className="sr-only"> </span>
            </span>

            {/* Visual Punctuation 4: Signature ThumbBatch Crimson Selection Checkmark + Curve */}
            <span
              aria-hidden="true"
              className="story-pre-finale story-glyph inline-flex items-center gap-3 sm:gap-5 shrink-0 select-none"
            >
              <span className="story-icon-accent inline-flex items-center justify-center w-10 h-10 sm:w-13 sm:h-13 rounded-2xl bg-crimson border border-ivory/25 shadow-[0_12px_30px_-8px_rgba(181,18,42,0.8)]">
                <svg className="w-5 h-5 sm:w-6 sm:h-6 text-ivory" viewBox="0 0 24 24" fill="none">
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
            <span className="story-pre-finale inline-flex items-baseline whitespace-nowrap text-[clamp(2.35rem,6.6vw,6.15rem)] font-semibold tracking-[-0.042em] leading-[1.04] text-ivory">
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
              className="story-pre-finale story-glyph inline-flex items-center gap-3 sm:gap-5 shrink-0 select-none"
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
                <svg className="w-5 h-5 sm:w-6 sm:h-6 text-ivory" viewBox="0 0 24 24" fill="none">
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

            {/* Phrase 6 Lead-In */}
            <span className="story-pre-finale inline-flex items-baseline whitespace-nowrap text-[clamp(2.35rem,6.6vw,6.15rem)] tracking-[-0.042em] leading-[1.04]">
              <span className="font-normal text-muted-foreground">Simple, seamless, and&nbsp;</span>
              <span className="font-editorial text-[1.14em] tracking-[-0.015em] text-ivory">
                free
              </span>
              <span className="font-normal text-muted-foreground">&nbsp;with</span>
              <span className="sr-only"> </span>
            </span>

            {/* Phrase 6 Finale — Pure Centered "ThumbBatch." (The SAME Element That Smoothly Pops & Surges!) */}
            <span
              ref={finaleRef}
              className="inline-block whitespace-nowrap text-[clamp(2.35rem,6.6vw,6.15rem)] font-semibold tracking-[-0.045em] leading-none text-ivory drop-shadow-[0_0_40px_rgba(181,18,42,0.45)] will-change-transform"
            >
              ThumbBatch<span className="text-crimson">.</span>
            </span>
          </p>
        </div>

        {/* Cinematic Boom Flash Layer (Crimson Halo -> Warm Ivory Exposure Bloom) */}
        <div
          aria-hidden="true"
          className="story-portal-layer pointer-events-none absolute inset-0 z-40 flex items-center justify-center overflow-hidden"
        >
          <div
            ref={flashCoreRef}
            className="w-[75vmax] h-[75vmax] rounded-full will-change-transform"
            style={{
              background:
                "radial-gradient(circle at center, #F5F0E6 0%, #F5F0E6 32%, rgba(181, 18, 42, 0.92) 60%, rgba(128, 0, 32, 0.5) 78%, transparent 100%)",
            }}
          />
          <div
            ref={flashOverlayRef}
            className="absolute inset-0 will-change-opacity"
            style={{
              background:
                "radial-gradient(circle at center, #F5F0E6 0%, #F5F0E6 52%, #E8C7C4 82%, #B5122A 100%)",
            }}
          />
        </div>

        {/* Overlaid Bottom Editorial Progress Filament */}
        <div
          ref={bottomRailRef}
          className="story-bottom-rail absolute bottom-0 inset-x-0 z-20 w-full max-w-5xl mx-auto px-4 sm:px-6 pb-8 sm:pb-10 pointer-events-none"
        >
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
