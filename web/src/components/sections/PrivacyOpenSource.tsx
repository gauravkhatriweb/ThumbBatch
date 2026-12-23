import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { Button } from "@/components/ui/button"

const PRINCIPLES = [
  {
    title: "No account required",
    description: "Free to use with no subscription, trial, or sign-up.",
  },
  {
    title: "Processed in your browser",
    description:
      "Thumbnails are retrieved directly from YouTube's image servers and packaged locally in Chrome — no ThumbBatch server is required.",
  },
  {
    title: "Open source under the MIT License",
    description:
      "Every line of code is public on GitHub. ThumbBatch is an independent project and is not affiliated with YouTube.",
  },
]

export function PrivacyOpenSource() {
  return (
    <section id="privacy" className="py-24 sm:py-32 px-4 sm:px-6 max-w-5xl mx-auto">
      <div className="rounded-3xl border border-white/[0.09] bg-card p-8 sm:p-14 lg:p-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-4">
              Privacy &amp; Open Source
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.1] text-foreground text-balance">
              Free to use.
              <br />
              Open to everyone.
            </h2>
            <p className="mt-4 text-sm sm:text-[15px] text-muted-foreground leading-relaxed">
              Built to stay simple, lightweight, and transparent from day one.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Button size="default" variant="outline" asChild className="rounded-full px-5">
                <Link
                  href="https://github.com/gauravkhatriweb/ThumbBatch"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Inspect on GitHub
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </Button>

              <Link
                href="https://github.com/gauravkhatriweb/ThumbBatch/blob/main/LICENSE"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-4 transition-colors"
              >
                Read MIT License
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 divide-y divide-border">
            {PRINCIPLES.map((item, idx) => (
              <div
                key={item.title}
                className={idx === 0 ? "pb-6" : idx === PRINCIPLES.length - 1 ? "pt-6" : "py-6"}
              >
                <h3 className="text-base font-semibold text-foreground mb-1.5">{item.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
