import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Reveal } from "@/components/motion/MotionPrimitives"

const PRINCIPLES = [
  {
    title: "No account, no subscription",
    description: "Free to use immediately with no sign-up, trial, or paid tiers.",
  },
  {
    title: "Handled in your browser",
    description:
      "Thumbnails are retrieved directly from YouTube's image servers and packaged locally in Chrome — no ThumbBatch server sits in between.",
  },
  {
    title: "Open source under the MIT License",
    description:
      "Every line of code is public on GitHub. ThumbBatch is an independent project and is not affiliated with YouTube.",
  },
]

export function PrivacyOpenSource() {
  return (
    <section
      id="privacy"
      className="relative py-28 sm:py-36 px-4 sm:px-6 border-y border-white/[0.06] bg-[#090A0D]"
    >
      {/* Restrained off-axis ambient sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[560px] h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"
      />

      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        <Reveal className="lg:col-span-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground mb-5">
            Privacy &amp; Open Source
          </p>

          <h2 className="text-3xl sm:text-5xl font-semibold tracking-[-0.035em] leading-[1.06] text-foreground text-balance">
            Free to use.
            <br />
            <span className="font-editorial text-[1.1em] tracking-[-0.01em]">Open</span> to
            everyone.
          </h2>

          <p className="mt-5 text-[15px] text-muted-foreground leading-relaxed max-w-sm">
            Lightweight software designed with respect for your time and your privacy.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-5">
            <Button size="default" variant="outline" asChild className="group px-6">
              <Link
                href="https://github.com/gauravkhatriweb/ThumbBatch"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>View on GitHub</span>
                <ArrowUpRight
                  className="w-4 h-4 opacity-75 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>

            <Link
              href="https://github.com/gauravkhatriweb/ThumbBatch/blob/main/LICENSE"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors animated-underline"
            >
              Read MIT License
            </Link>
          </div>
        </Reveal>

        <div className="lg:col-span-7 divide-y divide-white/[0.08]">
          {PRINCIPLES.map((item, idx) => (
            <Reveal key={item.title} delayMs={idx * 95}>
              <div
                className={
                  idx === 0
                    ? "pb-8"
                    : idx === PRINCIPLES.length - 1
                      ? "pt-8"
                      : "py-8"
                }
              >
                <h3 className="text-lg font-semibold tracking-[-0.02em] text-foreground mb-2">
                  {item.title}
                </h3>
                <p className="text-[15px] text-muted-foreground leading-relaxed">
                  {item.description}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
