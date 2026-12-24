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
      className="relative py-28 sm:py-36 px-4 sm:px-6 border-y border-steel-blue/30 bg-papaya-whip text-deep-space overflow-hidden"
    >
      {/* Subtle Flag Red top hairline & gentle Steel Blue coastal corner tint */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[560px] h-px bg-gradient-to-r from-transparent via-flag-red/50 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-24 w-[480px] h-[480px] rounded-full blur-[110px]"
        style={{
          background:
            "radial-gradient(circle at center, rgba(102, 155, 188, 0.22) 0%, transparent 72%)",
        }}
      />

      <div className="relative max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        <Reveal className="lg:col-span-5">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-molten-lava mb-5">
            Privacy &amp; Open Source
          </p>

          <h2 className="text-3xl sm:text-5xl font-semibold tracking-[-0.035em] leading-[1.06] text-deep-space text-balance">
            Free to use.
            <br />
            <span className="font-editorial text-[1.1em] tracking-[-0.01em] text-flag-red">
              Open
            </span>{" "}
            to everyone.
          </h2>

          <p className="mt-5 text-[15px] text-deep-space/80 leading-relaxed max-w-sm">
            Lightweight software designed with respect for your time and your privacy.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-5">
            <Button
              size="default"
              variant="ocean"
              asChild
              className="group px-6 focus-visible:ring-deep-space focus-visible:ring-offset-papaya-whip"
            >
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

            <Link
              href="https://github.com/gauravkhatriweb/ThumbBatch/blob/main/LICENSE"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-molten-lava hover:text-flag-red transition-colors animated-underline focus-visible:outline-deep-space"
            >
              Read MIT License
            </Link>
          </div>
        </Reveal>

        <div className="lg:col-span-7 divide-y divide-deep-space/15">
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
                <h3 className="text-lg font-semibold tracking-[-0.02em] text-deep-space mb-2">
                  {item.title}
                </h3>
                <p className="text-[15px] text-deep-space/80 leading-relaxed">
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
