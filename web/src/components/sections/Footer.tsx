import Link from "next/link"
import { BrandMark } from "@/components/ui/BrandMark"

export function Footer() {
  return (
    <footer className="border-t border-border mt-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <Link href="#" className="inline-flex items-center gap-2 text-foreground">
            <BrandMark size="sm" />
            <span className="text-sm font-semibold tracking-tight">ThumbBatch</span>
          </Link>
          <p className="text-xs text-muted-foreground">
            Open-source Chrome extension · Independent project, not affiliated with YouTube
          </p>
        </div>

        <nav aria-label="Footer links" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
          <Link
            href="https://github.com/gauravkhatriweb/ThumbBatch"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground transition-colors"
          >
            GitHub
          </Link>
          <Link
            href="https://github.com/gauravkhatriweb/ThumbBatch/blob/main/LICENSE"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground transition-colors"
          >
            MIT License
          </Link>
          <Link href="#install" className="hover:text-foreground transition-colors">
            Install
          </Link>
          <Link
            href="mailto:gauravkhatriweb@gmail.com"
            className="hover:text-foreground transition-colors"
          >
            Contact
          </Link>
        </nav>
      </div>
    </footer>
  )
}
