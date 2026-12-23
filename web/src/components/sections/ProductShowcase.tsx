"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import { Check, Download, Pause, Play, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandMark } from "@/components/ui/BrandMark"
import { SampleThumbArt } from "@/components/ui/SampleThumbArt"

type ContentType = "videos" | "shorts" | "streams"
type QualityPreset = "best" | "max" | "hd" | "sd" | "standard"
type OutputFormat = "original" | "jpg" | "png" | "webp"
type ScanPhase = "ready" | "scanning" | "paused" | "complete"
type ExportPhase = "idle" | "preparing" | "packaging" | "completed"

interface VariantInfo {
  width: number
  height: number
}

interface DemoThumb {
  id: string
  title: string
  type: ContentType
  duration: string
  art: "optics" | "editorial" | "studio" | "waveform" | "architecture" | "portrait" | "grid" | "archive"
  variants: Partial<Record<"max" | "sd" | "standard", VariantInfo>>
}

const SAMPLE_CHANNEL: DemoThumb[] = [
  {
    id: "thumb-1",
    title: "Camera Lenses Explained Simply",
    type: "videos",
    duration: "18:42",
    art: "optics",
    variants: {
      max: { width: 1280, height: 720 },
      sd: { width: 640, height: 480 },
      standard: { width: 480, height: 360 },
    },
  },
  {
    id: "thumb-2",
    title: "Designing Clean Editorial Layouts",
    type: "videos",
    duration: "14:09",
    art: "editorial",
    variants: {
      max: { width: 1280, height: 720 },
      sd: { width: 640, height: 480 },
      standard: { width: 480, height: 360 },
    },
  },
  {
    id: "thumb-3",
    title: "Warm Key Light Setup for Small Rooms",
    type: "videos",
    duration: "11:26",
    art: "studio",
    variants: {
      sd: { width: 640, height: 480 },
      standard: { width: 480, height: 360 },
    },
  },
  {
    id: "thumb-4",
    title: "Sound Design Breakdown",
    type: "shorts",
    duration: "0:54",
    art: "waveform",
    variants: {
      max: { width: 1280, height: 720 },
      sd: { width: 640, height: 480 },
      standard: { width: 480, height: 360 },
    },
  },
  {
    id: "thumb-5",
    title: "Modern Concrete Spaces",
    type: "videos",
    duration: "16:15",
    art: "architecture",
    variants: {
      max: { width: 1280, height: 720 },
      sd: { width: 640, height: 480 },
      standard: { width: 480, height: 360 },
    },
  },
  {
    id: "thumb-6",
    title: "Portrait Lighting Comparison",
    type: "videos",
    duration: "12:08",
    art: "portrait",
    variants: {
      max: { width: 1280, height: 720 },
      sd: { width: 640, height: 480 },
      standard: { width: 480, height: 360 },
    },
  },
  {
    id: "thumb-7",
    title: "Live Q&A: Thumbnail Composition Review",
    type: "streams",
    duration: "52:10",
    art: "grid",
    variants: {
      max: { width: 1280, height: 720 },
      sd: { width: 640, height: 480 },
      standard: { width: 480, height: 360 },
    },
  },
  {
    id: "thumb-8",
    title: "Early Studio Archive Clip",
    type: "videos",
    duration: "03:19",
    art: "archive",
    variants: {
      standard: { width: 480, height: 360 },
    },
  },
]

const QUALITY_OPTIONS: Array<{ value: QualityPreset; label: string }> = [
  { value: "best", label: "Best Available" },
  { value: "max", label: "Maximum Quality" },
  { value: "hd", label: "HD (1280×720)" },
  { value: "sd", label: "SD (640×480)" },
  { value: "standard", label: "Standard (480×360)" },
]

const FORMAT_OPTIONS: Array<{ value: OutputFormat; label: string }> = [
  { value: "original", label: "Original" },
  { value: "jpg", label: "JPG" },
  { value: "png", label: "PNG" },
  { value: "webp", label: "WebP" },
]

function resolveQuality(item: DemoThumb, preset: QualityPreset) {
  const order: Array<"max" | "sd" | "standard"> =
    preset === "sd"
      ? ["sd", "standard", "max"]
      : preset === "standard"
        ? ["standard", "sd", "max"]
        : ["max", "sd", "standard"]

  const preferred = order[0]
  const direct = item.variants[preferred]
  if (direct) {
    return {
      label: `${direct.width}×${direct.height}`,
      usedFallback: false,
    }
  }

  for (const key of order.slice(1)) {
    const fallback = item.variants[key]
    if (fallback) {
      return {
        label: `${fallback.width}×${fallback.height}`,
        usedFallback: preset !== "best",
      }
    }
  }

  return { label: "Unavailable", usedFallback: false }
}

const WORKFLOW_STEPS = [
  "Open a channel",
  "Collect thumbnails",
  "Select images",
  "Choose quality",
  "Download together",
]

export function ProductShowcase() {
  const [collectedCount, setCollectedCount] = useState(4)
  const [scanPhase, setScanPhase] = useState<ScanPhase>("ready")
  const [filterType, setFilterType] = useState<"all" | ContentType>("all")
  const [quality, setQuality] = useState<QualityPreset>("best")
  const [format, setFormat] = useState<OutputFormat>("original")
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(SAMPLE_CHANNEL.slice(0, 4).map((item) => item.id))
  )
  const [lastClickedIdx, setLastClickedIdx] = useState<number | null>(null)
  const [exportPhase, setExportPhase] = useState<ExportPhase>("idle")
  const [exportProgress, setExportProgress] = useState(0)

  const collectedRef = useRef(4)
  const scanTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const exportTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([])

  const stopTimers = () => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current)
      scanTimerRef.current = null
    }
    for (const timer of exportTimersRef.current) clearTimeout(timer)
    exportTimersRef.current = []
  }

  useEffect(() => stopTimers, [])

  const collectedItems = useMemo(
    () => SAMPLE_CHANNEL.slice(0, collectedCount),
    [collectedCount]
  )

  const visibleItems = useMemo(() => {
    if (filterType === "all") return collectedItems
    return collectedItems.filter((item) => item.type === filterType)
  }, [collectedItems, filterType])

  const selectedInView = useMemo(
    () => visibleItems.filter((item) => selectedIds.has(item.id)),
    [visibleItems, selectedIds]
  )

  const fallbackCount = useMemo(() => {
    let count = 0
    for (const item of selectedInView) {
      if (resolveQuality(item, quality).usedFallback) count++
    }
    return count
  }, [selectedInView, quality])

  const startScan = (restart = false) => {
    stopTimers()
    setExportPhase("idle")
    setExportProgress(0)

    if (restart) {
      collectedRef.current = 4
      setCollectedCount(4)
      setSelectedIds(new Set(SAMPLE_CHANNEL.slice(0, 4).map((item) => item.id)))
    }

    setScanPhase("scanning")
    scanTimerRef.current = setInterval(() => {
      const prev = collectedRef.current
      const next = Math.min(SAMPLE_CHANNEL.length, prev + 2)
      const added = SAMPLE_CHANNEL.slice(prev, next)

      collectedRef.current = next
      setCollectedCount(next)
      setSelectedIds((current) => {
        const updated = new Set(current)
        for (const item of added) updated.add(item.id)
        return updated
      })

      if (next >= SAMPLE_CHANNEL.length) {
        if (scanTimerRef.current) {
          clearInterval(scanTimerRef.current)
          scanTimerRef.current = null
        }
        setScanPhase("complete")
      }
    }, 600)
  }

  const pauseScan = () => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current)
      scanTimerRef.current = null
    }
    setScanPhase("paused")
  }

  const toggleCard = (id: string, index: number, shiftKey: boolean) => {
    if (exportPhase === "preparing" || exportPhase === "packaging") return

    setSelectedIds((prev) => {
      const next = new Set(prev)
      const shouldSelect = !next.has(id)

      if (shiftKey && lastClickedIdx !== null && lastClickedIdx !== index) {
        const start = Math.min(lastClickedIdx, index)
        const end = Math.max(lastClickedIdx, index)
        for (let i = start; i <= end; i++) {
          const item = visibleItems[i]
          if (!item) continue
          if (shouldSelect) next.add(item.id)
          else next.delete(item.id)
        }
      } else if (shouldSelect) {
        next.add(id)
      } else {
        next.delete(id)
      }

      return next
    })
    setLastClickedIdx(index)
  }

  const setAllVisible = (selected: boolean) => {
    if (exportPhase === "preparing" || exportPhase === "packaging") return
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const item of visibleItems) {
        if (selected) next.add(item.id)
        else next.delete(item.id)
      }
      return next
    })
  }

  const runDemoDownload = () => {
    if (selectedInView.length === 0) return
    for (const timer of exportTimersRef.current) clearTimeout(timer)
    exportTimersRef.current = []

    setExportPhase("preparing")
    setExportProgress(35)

    exportTimersRef.current.push(
      setTimeout(() => {
        setExportPhase("packaging")
        setExportProgress(82)
      }, 500),
      setTimeout(() => {
        setExportPhase("completed")
        setExportProgress(100)
      }, 1050)
    )
  }

  const activeStep =
    exportPhase === "completed"
      ? 5
      : exportPhase !== "idle"
        ? 4
        : quality !== "best" || format !== "original"
          ? 3
          : collectedCount > 4
            ? 2
            : 1

  const isExporting = exportPhase === "preparing" || exportPhase === "packaging"

  return (
    <section id="showcase" className="py-24 sm:py-32 px-4 sm:px-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-3">
            Product Showcase
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-foreground text-balance">
            See how it works.
          </h2>
        </div>

        <span className="text-xs text-muted-foreground self-start sm:self-end">
          Interactive demonstration · Sample channel
        </span>
      </div>

      {/* Quiet 5-Step Flow Bar */}
      <ol
        aria-label="ThumbBatch workflow steps"
        className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs mb-8 pb-6 border-b border-border"
      >
        {WORKFLOW_STEPS.map((label, idx) => {
          const stepNum = idx + 1
          const isReached = activeStep >= stepNum
          return (
            <li
              key={label}
              className={`inline-flex items-center gap-2 transition-colors ${
                isReached ? "text-foreground font-medium" : "text-muted-foreground"
              }`}
            >
              <span className="font-mono text-[11px] opacity-60">0{stepNum}</span>
              <span>{label}</span>
            </li>
          )
        })}
      </ol>

      {/* Clean Interactive Extension Frame */}
      <div className="rounded-2xl border border-white/[0.1] bg-card shadow-2xl overflow-hidden">
        {/* Top Channel & Collection Bar */}
        <div className="px-4 sm:px-6 py-4 border-b border-border bg-[#0C0C0F] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark size="md" />
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-sm font-semibold text-foreground">StudioCraft</span>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs ${
                    scanPhase === "scanning"
                      ? "text-foreground"
                      : scanPhase === "complete"
                        ? "text-emerald-400"
                        : "text-muted-foreground"
                  }`}
                >
                  {scanPhase === "scanning" && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] animate-subtle-pulse" />
                  )}
                  {scanPhase === "scanning"
                    ? "Collecting thumbnails…"
                    : scanPhase === "complete"
                      ? `All ${collectedCount} sample thumbnails collected`
                      : scanPhase === "paused"
                        ? `Paused · ${collectedCount} collected`
                        : `${collectedCount} of ${SAMPLE_CHANNEL.length} collected`}
                </span>
              </div>
              <p className="text-xs text-muted-foreground tabular-nums mt-0.5">
                {selectedInView.length} selected
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {scanPhase === "scanning" ? (
              <Button size="sm" variant="secondary" onClick={pauseScan} className="rounded-full px-4">
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                Pause
              </Button>
            ) : scanPhase === "paused" ? (
              <Button size="sm" onClick={() => startScan(false)} className="rounded-full px-4">
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Resume
              </Button>
            ) : collectedCount < SAMPLE_CHANNEL.length ? (
              <Button size="sm" onClick={() => startScan(false)} className="rounded-full px-4">
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Scan Channel
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => startScan(true)} className="rounded-full px-4">
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Scan Again
              </Button>
            )}

            <button
              type="button"
              onClick={() => setAllVisible(true)}
              disabled={isExporting}
              className="px-2.5 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:opacity-40"
            >
              Select all
            </button>
            <button
              type="button"
              onClick={() => setAllVisible(false)}
              disabled={isExporting}
              className="px-2.5 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:opacity-40"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="px-4 sm:px-6 py-3 border-b border-border bg-[#101014] flex items-center justify-between gap-3">
          <div className="flex items-center gap-1" role="tablist" aria-label="Filter channel content">
            {(
              [
                { id: "all", label: "All" },
                { id: "videos", label: "Videos" },
                { id: "shorts", label: "Shorts" },
                { id: "streams", label: "Live" },
              ] as const
            ).map((tab) => {
              const active = filterType === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilterType(tab.id)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground hover:bg-white/[0.05]"
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <span className="hidden sm:inline text-xs text-muted-foreground">
            Click cards to toggle selection
          </span>
        </div>

        {/* Thumbnail Grid */}
        <div className="p-4 sm:p-6 bg-[#09090B]">
          {visibleItems.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Click Scan Channel above to collect more items from this tab.
            </p>
          ) : (
            <div
              role="group"
              aria-label="Sample YouTube thumbnails"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
            >
              {visibleItems.map((item, idx) => {
                const isSelected = selectedIds.has(item.id)
                const resolved = resolveQuality(item, quality)

                return (
                  <div
                    key={item.id}
                    role="checkbox"
                    tabIndex={0}
                    aria-checked={isSelected}
                    aria-label={`${item.title} (${resolved.label})`}
                    onClick={(e) => toggleCard(item.id, idx, e.shiftKey)}
                    onKeyDown={(e) => {
                      if (e.key === " " || e.key === "Enter") {
                        e.preventDefault()
                        toggleCard(item.id, idx, e.shiftKey)
                      }
                    }}
                    className={`rounded-xl border overflow-hidden bg-[#121216] transition-all cursor-pointer select-none ${
                      isSelected
                        ? "border-[#DC2626]/85 ring-1 ring-[#DC2626]/20"
                        : "border-border opacity-50 hover:opacity-80"
                    }`}
                  >
                    <div className="relative aspect-video overflow-hidden">
                      <SampleThumbArt variant={item.art} />

                      <span
                        aria-hidden="true"
                        className={`absolute top-2 right-2 w-5 h-5 rounded-[5px] border flex items-center justify-center transition-colors ${
                          isSelected
                            ? "bg-[#DC2626] border-[#DC2626] text-white"
                            : "bg-black/50 border-white/70 text-transparent"
                        }`}
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>

                      <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-zinc-200">
                        {item.duration}
                      </span>

                      <span
                        className={`absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium text-white ${
                          resolved.usedFallback ? "bg-amber-600/95" : "bg-black/80"
                        }`}
                      >
                        {resolved.label}
                      </span>
                    </div>

                    <div className="px-3 py-2.5">
                      <p className="text-xs font-medium text-foreground truncate">{item.title}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Clean Quality, Format & Download Footer */}
        <div className="px-4 sm:px-6 py-4 border-t border-border bg-[#0C0C0F] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="grid grid-cols-2 gap-3 sm:w-96">
              <div>
                <label
                  htmlFor="showcase-quality"
                  className="block text-[11px] font-medium text-muted-foreground mb-1.5"
                >
                  Quality
                </label>
                <select
                  id="showcase-quality"
                  value={quality}
                  onChange={(e) => {
                    setQuality(e.target.value as QualityPreset)
                    setExportPhase("idle")
                  }}
                  className="w-full h-9 px-3 rounded-lg bg-[#15151A] border border-border text-xs text-foreground cursor-pointer"
                >
                  {QUALITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="showcase-format"
                  className="block text-[11px] font-medium text-muted-foreground mb-1.5"
                >
                  Format
                </label>
                <select
                  id="showcase-format"
                  value={format}
                  onChange={(e) => {
                    setFormat(e.target.value as OutputFormat)
                    setExportPhase("idle")
                  }}
                  className="w-full h-9 px-3 rounded-lg bg-[#15151A] border border-border text-xs text-foreground cursor-pointer"
                >
                  {FORMAT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Button
                size="default"
                onClick={runDemoDownload}
                disabled={selectedInView.length === 0 || isExporting}
                className="flex-1 sm:flex-none rounded-full px-6"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                {exportPhase === "preparing"
                  ? "Preparing thumbnails…"
                  : exportPhase === "packaging"
                    ? "Creating ZIP…"
                    : `Download ${selectedInView.length} ${
                        selectedInView.length === 1 ? "thumbnail" : "thumbnails"
                      }`}
              </Button>

              {exportPhase === "completed" && (
                <Button
                  size="default"
                  variant="ghost"
                  onClick={() => {
                    setExportPhase("idle")
                    setExportProgress(0)
                  }}
                  className="rounded-full"
                >
                  Reset
                </Button>
              )}
            </div>
          </div>

          {fallbackCount > 0 && (
            <p className="text-xs text-muted-foreground">
              {fallbackCount} selected {fallbackCount === 1 ? "video uses" : "videos use"} the
              closest available lower resolution automatically.
            </p>
          )}

          {exportPhase !== "idle" && (
            <div role="status" aria-live="polite" className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span
                  className={
                    exportPhase === "completed"
                      ? "text-emerald-400 font-medium"
                      : "text-foreground"
                  }
                >
                  {exportPhase === "preparing"
                    ? `Collecting ${selectedInView.length} thumbnails…`
                    : exportPhase === "packaging"
                      ? "Packaging your ZIP archive…"
                      : `Demo complete — ${selectedInView.length} thumbnails packaged together.`}
                </span>
                <span className="font-mono text-muted-foreground tabular-nums">
                  {exportProgress}%
                </span>
              </div>
              <div className="h-1 rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    exportPhase === "completed" ? "bg-emerald-500" : "bg-foreground"
                  }`}
                  style={{ width: `${exportProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
