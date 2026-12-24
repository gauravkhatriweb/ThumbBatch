import Link from "next/link"
import { BrandMark } from "@/components/ui/BrandMark"

export function Footer() {
  return (
    <footer className="border-t border-steel-blue/20 bg-[#001622]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex flex-col gap-1.5">
          <Link href="#" className="inline-flex items-center gap-2 text-papaya-whip">
            <BrandMark size="sm" />
            <span className="text-sm font-semibold tracking-[-0.02em]">ThumbBatch</span>
          </Link>
          <p className="text-xs text-muted-foreground">
            &copy; 2026 ThumbBatch · Independent open-source project, not affiliated with YouTube
          </p>
        </div>

        <nav
          aria-label="Footer links"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground"
        >
          <Link
            href="https://github.com/gauravkhatriweb/ThumbBatch"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-papaya-whip transition-colors animated-underline"
          >
            GitHub
          </Link>
          <Link href="#privacy" className="hover:text-papaya-whip transition-colors animated-underline">
            Privacy
          </Link>
          <Link
            href="https://github.com/gauravkhatriweb/ThumbBatch/blob/main/LICENSE"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-papaya-whip transition-colors animated-underline"
          >
            MIT License
          </Link>
        </nav>
      </div>
    </footer>
  )
}
