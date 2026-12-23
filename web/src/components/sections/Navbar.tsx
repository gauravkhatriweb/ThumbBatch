"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Menu, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandMark } from "@/components/ui/BrandMark"

const NAV_LINKS = [
  { href: "#showcase", label: "Showcase" },
  { href: "#benefits", label: "Features" },
  { href: "#privacy", label: "Open Source" },
]

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [mobileOpen])

  return (
    <header className="fixed top-0 inset-x-0 z-50 glass-header border-b border-border">
      <nav
        aria-label="Primary navigation"
        className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4"
      >
        <Link
          href="#"
          className="inline-flex items-center gap-2.5 text-foreground hover:opacity-90 transition-opacity shrink-0"
        >
          <BrandMark size="md" />
          <span className="font-semibold text-[15px] tracking-tight">ThumbBatch</span>
        </Link>

        <div className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap px-3.5 py-1.5 rounded-lg text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="https://github.com/gauravkhatriweb/ThumbBatch"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center whitespace-nowrap px-3 py-1.5 rounded-lg text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            GitHub
          </Link>

          <Button size="sm" asChild className="rounded-full px-4 h-9">
            <Link href="#install">Get ThumbBatch</Link>
          </Button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-border bg-card text-foreground hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            {mobileOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="md:hidden border-t border-border bg-[#0A0A0D] px-4 pt-3 pb-5 space-y-1 shadow-2xl"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-white/[0.05] transition-colors"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="https://github.com/gauravkhatriweb/ThumbBatch"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-white/[0.05] transition-colors"
          >
            Explore on GitHub
          </Link>
          <div className="pt-3 mt-2 border-t border-border">
            <Button size="default" asChild className="w-full rounded-full">
              <Link href="#install" onClick={() => setMobileOpen(false)}>
                Get ThumbBatch
              </Link>
            </Button>
          </div>
        </div>
      )}
    </header>
  )
}
