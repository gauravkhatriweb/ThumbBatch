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
          "linear-gradient(180deg, #111111 0%, #161012 58%, #0B0B0B 100%)",
      }}
    >
      {/* Rising Burgundy & Crimson Red closing ember horizon */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-[740px] h-[330px] rounded-full blur-[135px]"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(181, 18, 42, 0.28) 0%, rgba(128, 0, 32, 0.20) 45%, transparent 76%)",
        }}
      />

      <div className="relative max-w-4xl mx-auto">
        <Reveal className="text-center max-w-2xl mx-auto">
          <h2 className="text-4xl sm:text-6xl font-semibold tracking-[-0.04em] leading-[1.03] text-ivory text-balance">
            A{" "}
            <span className="font-editorial text-[1.12em] tracking-[-0.01em] text-ivory">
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
                  className="w-4 h-4 text-muted-foreground transition-transform duration-300 group-hover:text-ivory group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>
          </div>
        </Reveal>

        {/* Refined 3-Step Installation Strip */}
        <Reveal delayMs={130} className="mt-16 pt-12 border-t border-charcoal max-w-3xl mx-auto space-y-7">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {INSTALL_STEPS.map((item) => (
              <div key={item.step} className="space-y-2.5">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-burgundy border border-crimson/65 font-mono text-[11px] font-medium tracking-[0.14em] text-ivory">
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
