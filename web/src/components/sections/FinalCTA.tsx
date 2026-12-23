import Link from "next/link"
import { ArrowUpRight, Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { InstallCopyCommand } from "@/components/sections/InstallCopyCommand"

const INSTALL_STEPS = [
  {
    step: "01",
    text: "Download the open-source ZIP above (or clone the repository) and unzip it.",
  },
  {
    step: "02",
    text: "Open chrome://extensions in Chrome and switch on Developer mode.",
  },
  {
    step: "03",
    text: "Click Load unpacked, choose the src folder, and pin ThumbBatch to your toolbar.",
  },
]

export function FinalCTA() {
  return (
    <section id="install" className="py-24 sm:py-32 px-4 sm:px-6 max-w-5xl mx-auto">
      <div className="text-center max-w-2xl mx-auto">
        <h2 className="text-3xl sm:text-5xl font-bold tracking-[-0.035em] leading-[1.08] text-foreground text-balance">
          Make thumbnail collection effortless.
        </h2>
        <p className="mt-4 text-base text-muted-foreground text-balance">
          Available free directly from GitHub for Chrome and Chromium browsers.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button size="lg" asChild className="w-full sm:w-auto rounded-full h-11 px-7 text-sm">
            <Link
              href="https://github.com/gauravkhatriweb/ThumbBatch/archive/refs/heads/main.zip"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Get ThumbBatch
            </Link>
          </Button>

          <Button
            size="lg"
            variant="ghost"
            asChild
            className="w-full sm:w-auto rounded-full h-11 px-6 text-sm"
          >
            <Link
              href="https://github.com/gauravkhatriweb/ThumbBatch"
              target="_blank"
              rel="noopener noreferrer"
            >
              View Source on GitHub
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Minimal 3-Step Install Strip */}
      <div className="mt-14 pt-12 border-t border-border max-w-3xl mx-auto space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {INSTALL_STEPS.map((item) => (
            <div key={item.step} className="space-y-1.5">
              <span className="font-mono text-xs text-muted-foreground">{item.step}</span>
              <p className="text-sm text-muted-foreground leading-relaxed">{item.text}</p>
            </div>
          ))}
        </div>

        <div className="max-w-xl mx-auto">
          <InstallCopyCommand command="git clone https://github.com/gauravkhatriweb/ThumbBatch.git" />
        </div>
      </div>
    </section>
  )
}
