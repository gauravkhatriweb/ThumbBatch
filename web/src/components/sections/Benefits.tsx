const BENEFITS = [
  {
    number: "01",
    title: "Collect in Bulk",
    description:
      "Gather thumbnails from a YouTube channel or page without saving them one by one.",
  },
  {
    number: "02",
    title: "Choose Your Quality",
    description:
      "Pick the resolution and image format (JPG, PNG, or WebP) that works best for you.",
  },
  {
    number: "03",
    title: "Download Together",
    description:
      "Organize your selected thumbnails with clean names into one convenient ZIP download.",
  },
]

export function Benefits() {
  return (
    <section id="benefits" className="py-24 sm:py-28 px-4 sm:px-6 max-w-5xl mx-auto">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-12">
        {BENEFITS.map((item) => (
          <div key={item.title} className="pt-6 border-t border-border">
            <span className="block font-mono text-xs text-muted-foreground mb-5">
              {item.number}
            </span>
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-foreground mb-3">
              {item.title}
            </h2>
            <p className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed">
              {item.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}
