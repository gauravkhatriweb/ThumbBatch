import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { BrandMark } from "@/components/ui/BrandMark"

export function Footer() {
  return (
    <footer className="border-t border-border mt-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        {/* Brand */}
        <div className="md:col-span-5 space-y-3">
          <Link href="#" className="inline-flex items-center gap-2.5 text-foreground">
            <BrandMark size="md" />
            <span className="font-semibold text-[15px] tracking-tight">ThumbBatch</span>
          </Link>
          <p className="text-sm text-muted-foreground leading-relaxed max-w-sm">
            Open-source Chrome extension for scanning YouTube channels, verifying thumbnail quality,
            and exporting local ZIP archives privately.
          </p>
        </div>

        {/* Navigation */}
        <div className="md:col-span-3">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-foreground mb-4">
            Product
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="#showcase" className="text-muted-foreground hover:text-foreground transition-colors">
                Interactive Showcase
              </Link>
            </li>
            <li>
              <Link href="#features" className="text-muted-foreground hover:text-foreground transition-colors">
                Features
              </Link>
            </li>
            <li>
              <Link href="#how-it-works" className="text-muted-foreground hover:text-foreground transition-colors">
                How It Works
              </Link>
            </li>
            <li>
              <Link href="#privacy" className="text-muted-foreground hover:text-foreground transition-colors">
                Privacy &amp; Architecture
              </Link>
            </li>
            <li>
              <Link href="#install" className="text-muted-foreground hover:text-foreground transition-colors">
                Install Guide
              </Link>
            </li>
            <li>
              <Link href="#faq" className="text-muted-foreground hover:text-foreground transition-colors">
                FAQ
              </Link>
            </li>
          </ul>
        </div>

        {/* Project & Source */}
        <div className="md:col-span-4">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-foreground mb-4">
            Open Source
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link
                href="https://github.com/gauravkhatriweb/ThumbBatch"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
              >
                GitHub Repository
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link
                href="https://github.com/gauravkhatriweb/ThumbBatch/blob/main/LICENSE"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
              >
                MIT License
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link
                href="https://github.com/gauravkhatriweb/ThumbBatch/issues"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
              >
                Report an Issue
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link
                href="mailto:gauravkhatriweb@gmail.com"
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                gauravkhatriweb@gmail.com
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <p>&copy; 2026 ThumbBatch · Built by Gaurav Khatri</p>
          <p>MIT License · Zero Backend · No Tracking</p>
        </div>
      </div>
    </footer>
  )
}
