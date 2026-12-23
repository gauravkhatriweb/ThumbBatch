import Link from "next/link"
import { ArrowUpRight, Download } from "lucide-react"
import { Button } from "@/components/ui/button"

export function FinalCTA() {
  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      <div className="relative rounded-3xl border border-white/12 bg-gradient-to-b from-white/[0.04] to-card p-8 sm:p-14 text-center overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/2 -translate-x-1/2 w-[520px] h-[220px] rounded-full bg-[#DC2626]/[0.1] blur-[90px]"
        />

        <div className="relative max-w-2xl mx-auto">
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-balance">
            Collect clean YouTube thumbnails without the friction.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-muted-foreground text-balance">
            Load the open-source extension in Chrome in under a minute. Free forever, zero tracking,
            full-channel support built in.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button size="lg" asChild className="w-full sm:w-auto h-12 px-7 text-[15px]">
              <Link href="#install">
                <Download className="w-4 h-4" aria-hidden="true" />
                Install ThumbBatch
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="w-full sm:w-auto h-12 px-7 text-[15px]">
              <Link
                href="https://github.com/gauravkhatriweb/ThumbBatch"
                target="_blank"
                rel="noopener noreferrer"
              >
                View on GitHub
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
