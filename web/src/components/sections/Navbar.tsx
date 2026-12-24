"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { ArrowUpRight, Menu, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandMark } from "@/components/ui/BrandMark"

const NAV_LINKS = [
  { href: "#benefits", label: "Benefits" },
  { href: "#privacy", label: "Open Source" },
  { href: "#install", label: "Install" },
]

export function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [mobileOpen])

  return (
    <header className="fixed top-0 inset-x-0 z-50 px-3 sm:px-6 pt-3 transition-all duration-300">
      <nav
        aria-label="Primary navigation"
        className={`max-w-5xl mx-auto h-14 px-4 sm:px-5 rounded-full border flex items-center justify-between gap-4 transition-all duration-500 ${
          scrolled || mobileOpen
            ? "nav-glass-scrolled"
            : "border-transparent bg-transparent"
        }`}
      >
        <Link
          href="#"
          className="inline-flex items-center gap-2.5 text-papaya-whip hover:opacity-90 transition-opacity shrink-0"
        >
          <BrandMark size="md" />
          <span className="font-semibold text-[15px] tracking-[-0.02em]">ThumbBatch</span>
        </Link>

        <div className="hidden md:flex items-center gap-7">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap text-[13.5px] text-muted-foreground hover:text-papaya-whip transition-colors animated-underline"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="https://github.com/gauravkhatriweb/ThumbBatch"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1 whitespace-nowrap text-[13.5px] text-muted-foreground hover:text-papaya-whip transition-colors animated-underline"
          >
            GitHub
            <ArrowUpRight className="w-3.5 h-3.5 text-steel-blue" aria-hidden="true" />
          </Link>

          <Button size="sm" variant="cream" asChild className="h-9 px-4 text-xs font-semibold">
            <Link href="#install">Get ThumbBatch</Link>
          </Button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full border border-steel-blue/35 bg-deep-space/90 text-papaya-whip hover:bg-deep-space hover:border-steel-blue/65 transition-colors cursor-pointer"
          >
            {mobileOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {/* Mobile Navigation Sheet */}
      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="md:hidden max-w-5xl mx-auto mt-2.5 rounded-2xl border border-steel-blue/30 bg-[#001E2E]/[0.98] backdrop-blur-2xl shadow-[0_28px_70px_-10px_rgba(0,10,18,0.95)] p-3 space-y-1"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block px-4 py-3 rounded-xl text-[15px] font-medium text-papaya-whip/90 hover:text-papaya-whip hover:bg-steel-blue/15 transition-colors"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="https://github.com/gauravkhatriweb/ThumbBatch"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-between px-4 py-3 rounded-xl text-[15px] font-medium text-muted-foreground hover:text-papaya-whip hover:bg-steel-blue/15 transition-colors border-t border-steel-blue/20 mt-1 pt-3"
          >
            <span>Explore on GitHub</span>
            <ArrowUpRight className="w-4 h-4 text-steel-blue" aria-hidden="true" />
          </Link>
        </div>
      )}
    </header>
  )
}
