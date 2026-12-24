import Link from "next/link"
import { ArrowUpRight, Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { InstallCopyCommand } from "@/components/sections/InstallCopyCommand"
import { Reveal } from "@/components/motion/MotionPrimitives"

const INSTALL_STEPS = [
  {
    step: "01",
    text: "Download and unzip the open-source folder above.",
  },
  {
    step: "02",
    text: "Open chrome://extensions and enable Developer mode.",
  },
  {
    step: "03",
    text: "Click Load unpacked, choose the src folder, and pin ThumbBatch.",
  },
]

export function FinalCTA() {
  return (
    <section
      id="install"
      className="relative py-28 sm:py-36 px-4 sm:px-6 overflow-hidden"
      style={{
        background:
          "linear-gradient(180deg, #001B29 0%, #00273C 55%, #001622 100%)",
      }}
    >
      {/* Rising Molten Lava & Flag Red horizon lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-[720px] h-[320px] rounded-full blur-[135px]"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(193, 18, 31, 0.24) 0%, rgba(120, 0, 0, 0.16) 45%, transparent 76%)",
        }}
      />

      <div className="relative max-w-4xl mx-auto">
        <Reveal className="text-center max-w-2xl mx-auto">
          <h2 className="text-4xl sm:text-6xl font-semibold tracking-[-0.04em] leading-[1.03] text-papaya-whip text-balance">
            A{" "}
            <span className="font-editorial text-[1.12em] tracking-[-0.01em] text-papaya-whip">
              simpler
            </span>{" "}
            way to collect thumbnails.
          </h2>

          <p className="mt-5 text-base sm:text-lg text-muted-foreground text-balance">
            Free to install from GitHub for Google Chrome and Chromium browsers.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Button size="lg" asChild className="w-full sm:w-auto font-semibold px-8">
              <Link
                href="https://github.com/gauravkhatriweb/ThumbBatch/archive/refs/heads/main.zip"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Get ThumbBatch</span>
              </Link>
            </Button>

            <Button size="lg" variant="outline" asChild className="group w-full sm:w-auto px-7">
              <Link
                href="https://github.com/gauravkhatriweb/ThumbBatch"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>View on GitHub</span>
                <ArrowUpRight
                  className="w-4 h-4 text-steel-blue transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>
          </div>
        </Reveal>

        {/* Refined 3-Step Installation Strip */}
        <Reveal delayMs={130} className="mt-16 pt-12 border-t border-steel-blue/25 max-w-3xl mx-auto space-y-7">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {INSTALL_STEPS.map((item) => (
              <div key={item.step} className="space-y-2.5">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-molten-lava/90 border border-flag-red/55 font-mono text-[11px] font-medium tracking-[0.14em] text-papaya-whip">
                  {item.step}
                </span>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>

          <div className="max-w-xl mx-auto">
            <InstallCopyCommand command="git clone https://github.com/gauravkhatriweb/ThumbBatch.git" />
          </div>
        </Reveal>
      </div>
    </section>
  )
}
