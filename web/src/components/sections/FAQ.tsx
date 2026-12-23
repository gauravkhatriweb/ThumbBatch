import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

const FAQS = [
  {
    q: "Does ThumbBatch stop at 50 thumbnails on large YouTube channels?",
    a: "No. Clicking Scan Entire Channel opens the persistent Chrome Side Panel and continuously auto-scrolls the channel until the available feed is exhausted. There is no hard-coded 50-video limit, and an optional safety cap defaults to Unlimited.",
  },
  {
    q: "What happens if I close the popup or switch tabs during a scan or ZIP export?",
    a: "Full-channel scanning runs in the Chrome Side Panel coordinated by a Manifest V3 background service worker, and bulk ZIP creation runs inside an MV3 Offscreen Document. Closing the popup does not abort active scans or ZIP downloads.",
  },
  {
    q: "Which thumbnail resolutions and output formats are supported?",
    a: "You can choose Best Available (default), Maximum Quality, HD (1280×720+), SD (640×480), or Standard (480×360), with an optional fallback toggle when a higher resolution doesn't exist. Supported output formats are Original, JPG, PNG, and WebP (using native YouTube WebP when available or real client-side conversion).",
  },
  {
    q: "Can I separate Videos, Shorts, and Live streams?",
    a: "Yes. You can scan Videos, Shorts, or Live tabs independently, or select All Tabs to scan each available tab sequentially while deduplicating overlapping video IDs and filtering by content type.",
  },
  {
    q: "Is ThumbBatch really free and private?",
    a: "Yes. ThumbBatch is 100% free and open source under the MIT License. It has no backend server, no user accounts, no analytics, and no tracking. Images are fetched directly from YouTube's public CDN (i.ytimg.com) and packaged locally in Chrome.",
  },
  {
    q: "Why do I install it in Chrome Developer Mode instead of the Chrome Web Store?",
    a: "ThumbBatch is currently distributed directly from GitHub so anyone can inspect and load the open-source build immediately without waiting on store review. A Chrome Web Store release may be added later, and this site will update once published.",
  },
  {
    q: "Does ThumbBatch download YouTube video or audio files?",
    a: "No. ThumbBatch is strictly for thumbnail images (plus an optional index.csv metadata manifest inside bulk ZIP archives). It does not download video or audio streams.",
  },
]

export function FAQ() {
  return (
    <section id="faq" className="py-24 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
      <div className="text-center mb-12">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#F87171] mb-3">FAQ</p>
        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          Common questions, straight answers.
        </h2>
      </div>

      <div className="rounded-2xl border border-border bg-card px-5 sm:px-8 py-2">
        <Accordion type="single" collapsible className="w-full">
          {FAQS.map((faq, i) => (
            <AccordionItem
              key={faq.q}
              value={`faq-${i}`}
              className={i === FAQS.length - 1 ? "border-b-0" : "border-border"}
            >
              <AccordionTrigger className="text-left text-sm sm:text-base font-semibold text-foreground hover:no-underline py-5 cursor-pointer">
                {faq.q}
              </AccordionTrigger>
              <AccordionContent className="text-sm text-muted-foreground leading-relaxed pb-5">
                {faq.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  )
}
