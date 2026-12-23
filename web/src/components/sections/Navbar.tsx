"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Menu, X, ArrowUpRight, Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandMark } from "@/components/ui/BrandMark"

const NAV_LINKS = [
  { href: "#showcase", label: "Showcase" },
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#privacy", label: "Privacy" },
  { href: "#install", label: "Install" },
  { href: "#faq", label: "FAQ" },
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
    <header className="fixed top-0 inset-x-0 z-50 glass-nav border-b border-border">
      <nav
        aria-label="Primary navigation"
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4"
      >
        <Link
          href="#"
          className="inline-flex items-center gap-2.5 text-foreground hover:opacity-90 transition-opacity"
        >
          <BrandMark size="md" />
          <span className="font-semibold text-[15px] tracking-tight">ThumbBatch</span>
        </Link>

        <div className="hidden lg:flex items-center gap-1">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap px-3 py-1.5 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-white/[0.04] transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="https://github.com/gauravkhatriweb/ThumbBatch"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1 whitespace-nowrap px-3 py-1.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-white/[0.05] transition-colors"
          >
            GitHub
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>

          <Button size="sm" asChild className="shrink-0">
            <Link href="#install">
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Install</span>
            </Link>
          </Button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-border bg-card text-foreground hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
          >
            {mobileOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {/* Mobile & Tablet Navigation Drawer */}
      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="lg:hidden border-t border-border bg-[#0B0B0E] px-4 pt-3 pb-5 space-y-1 shadow-2xl"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-white/[0.05] transition-colors"
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-3 mt-2 border-t border-border flex flex-col gap-2">
            <Button size="default" asChild className="w-full">
              <Link href="#install" onClick={() => setMobileOpen(false)}>
                <Download className="w-4 h-4" aria-hidden="true" />
                Install ThumbBatch
              </Link>
            </Button>
            <Button size="default" variant="outline" asChild className="w-full">
              <Link
                href="https://github.com/gauravkhatriweb/ThumbBatch"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
              >
                View on GitHub
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      )}
    </header>
  )
}
