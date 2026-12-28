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
      className="relative py-28 sm:py-36 px-4 sm:px-6 border-y border-charcoal/25 bg-ivory text-jet overflow-hidden"
    >
      {/* Crisp Crimson top hairline & subtle Burgundy corner warmth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[560px] h-px bg-gradient-to-r from-transparent via-crimson/65 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-36 -right-24 w-[480px] h-[480px] rounded-full blur-[120px]"
        style={{
          background:
            "radial-gradient(circle at center, rgba(128, 0, 32, 0.14) 0%, transparent 72%)",
        }}
      />

      <div className="relative max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        <Reveal className="lg:col-span-5">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-burgundy mb-5">
            Privacy &amp; Open Source
          </p>

          <h2 className="text-3xl sm:text-5xl font-semibold tracking-[-0.035em] leading-[1.06] text-jet text-balance">
            Free to use.
            <br />
            <span className="font-editorial text-[1.1em] tracking-[-0.01em] text-crimson">
              Open
            </span>{" "}
            to everyone.
          </h2>

          <p className="mt-5 text-[15px] text-charcoal leading-relaxed max-w-sm">
            Lightweight software designed with respect for your time and your privacy.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-5">
            <Button
              size="default"
              variant="jet"
              asChild
              className="group px-6 focus-visible:ring-jet focus-visible:ring-offset-ivory"
            >
              <Link
                href="https://github.com/gauravkhatriweb/ThumbBatch"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>View on GitHub</span>
                <ArrowUpRight
                  className="w-4 h-4 text-ivory/80 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>

            <Link
              href="https://github.com/gauravkhatriweb/ThumbBatch/blob/main/LICENSE"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-burgundy hover:text-crimson transition-colors animated-underline focus-visible:outline-jet"
            >
              Read MIT License
            </Link>
          </div>
        </Reveal>

        <div className="lg:col-span-7 divide-y divide-charcoal/20">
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
                <h3 className="text-lg font-semibold tracking-[-0.02em] text-jet mb-2">
                  {item.title}
                </h3>
                <p className="text-[15px] text-charcoal leading-relaxed">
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
