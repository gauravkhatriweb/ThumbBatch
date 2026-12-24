"use client"

import { useEffect, useRef, useState, type ReactNode, type PointerEvent } from "react"
import { cn } from "@/lib/utils"

interface RevealProps {
  children: ReactNode
  className?: string
  delayMs?: number
}

/**
 * GPU-friendly scroll reveal (opacity + translate3d) with strict IntersectionObserver cleanup
 * and automatic prefers-reduced-motion bypass.
 */
export function Reveal({ children, className, delayMs = 0 }: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const raf = requestAnimationFrame(() => setVisible(true))
      return () => cancelAnimationFrame(raf)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.06, rootMargin: "0px 0px -12px 0px" }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      style={delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={cn("reveal-base", visible && "reveal-visible", className)}
    >
      {children}
    </div>
  )
}

interface SpotlightCardProps {
  children: ReactNode
  className?: string
}

/**
 * Pointer-lit Deep Space Blue surface: updates CSS custom properties directly on the DOM node
 * for zero React re-renders and silky 60/120fps specular feedback on desktop pointers.
 */
export function SpotlightCard({ children, className }: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement | null>(null)

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    ref.current.style.setProperty("--spot-x", `${e.clientX - rect.left}px`)
    ref.current.style.setProperty("--spot-y", `${e.clientY - rect.top}px`)
    ref.current.style.setProperty("--spot-opacity", "1")
  }

  const handlePointerLeave = () => {
    if (!ref.current) return
    ref.current.style.setProperty("--spot-opacity", "0")
  }

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn("spotlight-surface rounded-2xl", className)}
    >
      {children}
    </div>
  )
}

interface ParallaxAuraProps {
  children: ReactNode
  className?: string
  speed?: number
}

/**
 * Subtle scroll-linked parallax wrapper for atmospheric lighting layers.
 * Automatically disabled on mobile viewports and when prefers-reduced-motion is active.
 */
export function ParallaxAura({ children, className, speed = 0.16 }: ParallaxAuraProps) {
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    if (window.matchMedia("(max-width: 767px)").matches) return

    let rafId = 0

    const update = () => {
      rafId = 0
      const offset = Math.min(120, Math.max(-40, window.scrollY * speed))
      el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`
    }

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(update)
    }

    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [speed])

  return (
    <div ref={ref} className={className} aria-hidden="true">
      {children}
    </div>
  )
}
