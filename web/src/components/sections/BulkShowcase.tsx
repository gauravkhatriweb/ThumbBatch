"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import {
  Check,
  Download,
  FileSpreadsheet,
  Pause,
  Play,
  RotateCcw,
  Search,
  Square,
  CheckSquare,
  Sparkles,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { BrandMark } from "@/components/ui/BrandMark"

type ContentType = "videos" | "shorts" | "streams"
type QualityPreset = "best" | "max" | "hd" | "sd" | "standard"
type OutputFormat = "original" | "jpg" | "png" | "webp"
type ScanPhase = "ready" | "scanning" | "paused" | "complete"
type ExportPhase = "idle" | "downloading" | "zipping" | "saving" | "completed"

interface VariantInfo {
  variant: "maxresdefault" | "sddefault" | "hqdefault"
  width: number
  height: number
  sizeKb: number
}

interface DemoVideo {
  id: string
  title: string
  contentType: ContentType
  duration: string
  accent: string
  accentBadge: string
  category: string
  variants: Partial<Record<"maxresdefault" | "sddefault" | "hqdefault", VariantInfo>>
}

const DEMO_CATALOG: DemoVideo[] = [
  {
    id: "j2OwxOGwadU",
    title: "Visualizing Fourier Transforms from Scratch",
    contentType: "videos",
    duration: "21:14",
    accent: "from-sky-500/30 via-blue-900/40 to-zinc-950",
    accentBadge: "Math",
    category: "Deep Dive",
    variants: {
      maxresdefault: { variant: "maxresdefault", width: 1280, height: 720, sizeKb: 112 },
      sddefault: { variant: "sddefault", width: 640, height: 480, sizeKb: 42 },
      hqdefault: { variant: "hqdefault", width: 480, height: 360, sizeKb: 24 },
    },
  },
  {
    id: "m9Xk2Lp8Q0A",
    title: "Design Systems That Scale Without Friction",
    contentType: "videos",
    duration: "14:38",
    accent: "from-emerald-500/30 via-teal-900/40 to-zinc-950",
    accentBadge: "UI/UX",
    category: "System",
    variants: {
      maxresdefault: { variant: "maxresdefault", width: 1280, height: 720, sizeKb: 96 },
      sddefault: { variant: "sddefault", width: 640, height: 480, sizeKb: 38 },
      hqdefault: { variant: "hqdefault", width: 480, height: 360, sizeKb: 22 },
    },
  },
  {
    id: "kP4nR7tV2wE",
    title: "Studio Lighting Setup for Tiny Desks",
    contentType: "videos",
    duration: "11:05",
    accent: "from-amber-500/30 via-orange-900/40 to-zinc-950",
    accentBadge: "Gear",
    category: "Studio",
    variants: {
      sddefault: { variant: "sddefault", width: 640, height: 480, sizeKb: 44 },
      hqdefault: { variant: "hqdefault", width: 480, height: 360, sizeKb: 25 },
    },
  },
  {
    id: "qW8zB3cN6rM",
    title: "Why Fast Software Feels Effortless",
    contentType: "videos",
    duration: "16:52",
    accent: "from-rose-500/30 via-red-900/40 to-zinc-950",
    accentBadge: "Eng",
    category: "Essay",
    variants: {
      maxresdefault: { variant: "maxresdefault", width: 1280, height: 720, sizeKb: 104 },
      sddefault: { variant: "sddefault", width: 640, height: 480, sizeKb: 40 },
      hqdefault: { variant: "hqdefault", width: 480, height: 360, sizeKb: 23 },
    },
  },
  {
    id: "sH1vY5nK9pL",
    title: "1-Minute Color Grading Trick",
    contentType: "shorts",
    duration: "0:58",
    accent: "from-fuchsia-500/30 via-purple-900/40 to-zinc-950",
    accentBadge: "Short",
    category: "Clip",
    variants: {
      maxresdefault: { variant: "maxresdefault", width: 1280, height: 720, sizeKb: 84 },
      sddefault: { variant: "sddefault", width: 640, height: 480, sizeKb: 34 },
      hqdefault: { variant: "hqdefault", width: 480, height: 360, sizeKb: 19 },
    },
  },
  {
    id: "tR2dF6mJ8xC",
    title: "Live Q&A: Building Local-First Chrome Tools",
    contentType: "streams",
    duration: "1:18:20",
    accent: "from-red-500/30 via-rose-950/50 to-zinc-950",
    accentBadge: "Live",
    category: "Stream",
    variants: {
      maxresdefault: { variant: "maxresdefault", width: 1280, height: 720, sizeKb: 120 },
      sddefault: { variant: "sddefault", width: 640, height: 480, sizeKb: 46 },
      hqdefault: { variant: "hqdefault", width: 480, height: 360, sizeKb: 26 },
    },
  },
  {
    id: "bN5xM1vP4wQ",
    title: "How Browser ZIP Streams Avoid RAM Spikes",
    contentType: "videos",
    duration: "13:19",
    accent: "from-cyan-500/30 via-sky-900/40 to-zinc-950",
    accentBadge: "Perf",
    category: "Code",
    variants: {
      maxresdefault: { variant: "maxresdefault", width: 1280, height: 720, sizeKb: 98 },
      sddefault: { variant: "sddefault", width: 640, height: 480, sizeKb: 39 },
      hqdefault: { variant: "hqdefault", width: 480, height: 360, sizeKb: 21 },
    },
  },
  {
    id: "jNQXAC9IVRw",
    title: "First Channel Upload (2005 Archive)",
    contentType: "videos",
    duration: "00:19",
    accent: "from-zinc-500/30 via-stone-800/50 to-zinc-950",
    accentBadge: "Archive",
    category: "Legacy",
    variants: {
      hqdefault: { variant: "hqdefault", width: 480, height: 360, sizeKb: 18 },
    },
  },
  {
    id: "vC7gH2jL9sD",
    title: "Typography Rules Every Creator Ignores",
    contentType: "videos",
    duration: "12:44",
    accent: "from-indigo-500/30 via-slate-900/50 to-zinc-950",
    accentBadge: "Type",
    category: "Design",
    variants: {
      maxresdefault: { variant: "maxresdefault", width: 1280, height: 720, sizeKb: 108 },
      sddefault: { variant: "sddefault", width: 640, height: 480, sizeKb: 41 },
      hqdefault: { variant: "hqdefault", width: 480, height: 360, sizeKb: 22 },
    },
  },
  {
    id: "xZ3qW8eR5tY",
    title: "Thumbnail Contrast Test in 45 Seconds",
    contentType: "shorts",
    duration: "0:45",
    accent: "from-lime-500/25 via-emerald-950/50 to-zinc-950",
    accentBadge: "Short",
    category: "Clip",
    variants: {
      sddefault: { variant: "sddefault", width: 640, height: 480, sizeKb: 36 },
      hqdefault: { variant: "hqdefault", width: 480, height: 360, sizeKb: 20 },
    },
  },
  {
    id: "pL6kM4nB2vF",
    title: "Live Breakdown: 100 Viral Thumbnails",
    contentType: "streams",
    duration: "54:10",
    accent: "from-orange-500/30 via-red-950/50 to-zinc-950",
    accentBadge: "Live",
    category: "Stream",
    variants: {
      maxresdefault: { variant: "maxresdefault", width: 1280, height: 720, sizeKb: 118 },
      sddefault: { variant: "sddefault", width: 640, height: 480, sizeKb: 43 },
      hqdefault: { variant: "hqdefault", width: 480, height: 360, sizeKb: 25 },
    },
  },
  {
    id: "uI9oP3aS7dG",
    title: "Minimalist Desk Tour & Cable Routing",
    contentType: "videos",
    duration: "09:31",
    accent: "from-teal-500/25 via-zinc-900/60 to-zinc-950",
    accentBadge: "Setup",
    category: "Tour",
    variants: {
      maxresdefault: { variant: "maxresdefault", width: 1280, height: 720, sizeKb: 101 },
      sddefault: { variant: "sddefault", width: 640, height: 480, sizeKb: 37 },
      hqdefault: { variant: "hqdefault", width: 480, height: 360, sizeKb: 21 },
    },
  },
]

const QUALITY_LABELS: Record<QualityPreset, string> = {
  best: "Best Available",
  max: "Maximum Quality",
  hd: "HD (1280×720+)",
  sd: "SD (640×480)",
  standard: "Standard (480×360)",
}

const FORMAT_LABELS: Record<OutputFormat, string> = {
  original: "Original (JPG)",
  jpg: "JPG",
  png: "PNG",
  webp: "WebP",
}

function evaluateDemoQuality(
  video: DemoVideo,
  preset: QualityPreset,
  allowFallback: boolean
): {
  ok: boolean
  variant?: VariantInfo
  usedFallback: boolean
  badge: string
} {
  const order: Array<"maxresdefault" | "sddefault" | "hqdefault"> =
    preset === "sd"
      ? ["sddefault", "hqdefault", "maxresdefault"]
      : preset === "standard"
        ? ["hqdefault", "sddefault", "maxresdefault"]
        : ["maxresdefault", "sddefault", "hqdefault"]

  const preferred = order[0]
  const exact = video.variants[preferred]

  if (exact) {
    return {
      ok: true,
      variant: exact,
      usedFallback: false,
      badge: `${exact.width}×${exact.height}`,
    }
  }

  if (preset !== "best" && !allowFallback) {
    return {
      ok: false,
      usedFallback: false,
      badge: "No match",
    }
  }

  for (const key of order.slice(1)) {
    const fb = video.variants[key]
    if (fb) {
      return {
        ok: true,
        variant: fb,
        usedFallback: preset !== "best",
        badge: preset === "best" ? `${fb.width}×${fb.height}` : `↳ ${fb.width}×${fb.height}`,
      }
    }
  }

  return { ok: false, usedFallback: false, badge: "Unavailable" }
}

export function BulkShowcase() {
  const [discoveredCount, setDiscoveredCount] = useState(6)
  const [scanPhase, setScanPhase] = useState<ScanPhase>("ready")
  const [filterType, setFilterType] = useState<"all" | ContentType>("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [qualityPreset, setQualityPreset] = useState<QualityPreset>("best")
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("original")
  const [allowFallback, setAllowFallback] = useState(true)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(DEMO_CATALOG.slice(0, 6).map((v) => v.id))
  )
  const [lastClickedIdx, setLastClickedIdx] = useState<number | null>(null)
  const [exportPhase, setExportPhase] = useState<ExportPhase>("idle")
  const [exportCompletedCount, setExportCompletedCount] = useState(0)
  const [showCsvPreview, setShowCsvPreview] = useState(false)

  const scanTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const exportTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([])
  const discoveredCountRef = useRef(6)

  const clearScanTimer = () => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current)
      scanTimerRef.current = null
    }
  }

  const clearExportTimers = () => {
    for (const t of exportTimersRef.current) clearTimeout(t)
    exportTimersRef.current = []
  }

  useEffect(() => {
    return () => {
      clearScanTimer()
      clearExportTimers()
    }
  }, [])

  const discoveredItems = useMemo(
    () => DEMO_CATALOG.slice(0, discoveredCount),
    [discoveredCount]
  )

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return discoveredItems.filter((item) => {
      if (filterType !== "all" && item.contentType !== filterType) return false
      if (q && !item.title.toLowerCase().includes(q) && !item.id.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [discoveredItems, filterType, searchQuery])

  const countsByType = useMemo(() => {
    const counts = { all: discoveredItems.length, videos: 0, shorts: 0, streams: 0 }
    for (const item of discoveredItems) counts[item.contentType]++
    return counts
  }, [discoveredItems])

  const qualitySummary = useMemo(() => {
    let selected = 0
    let nativeMatch = 0
    let fallback = 0
    let skipped = 0
    let totalKb = 0

    for (const item of discoveredItems) {
      if (!selectedIds.has(item.id)) continue
      if (filterType !== "all" && item.contentType !== filterType) continue
      selected++
      const ev = evaluateDemoQuality(item, qualityPreset, allowFallback)
      if (ev.ok && ev.variant) {
        if (ev.usedFallback) fallback++
        else nativeMatch++
        const multiplier =
          outputFormat === "png" ? 4.2 : outputFormat === "webp" ? 0.52 : 1
        totalKb += Math.round(ev.variant.sizeKb * multiplier)
      } else {
        skipped++
      }
    }
    return {
      selected,
      downloadable: nativeMatch + fallback,
      nativeMatch,
      fallback,
      skipped,
      totalKb,
    }
  }, [discoveredItems, selectedIds, filterType, qualityPreset, allowFallback, outputFormat])

  const startChannelScan = (restart = false) => {
    clearScanTimer()
    clearExportTimers()
    setExportPhase("idle")
    setShowCsvPreview(false)

    if (restart) {
      discoveredCountRef.current = 3
      setDiscoveredCount(3)
      setSelectedIds(new Set(DEMO_CATALOG.slice(0, 3).map((v) => v.id)))
    }
    setScanPhase("scanning")

    scanTimerRef.current = setInterval(() => {
      const prev = discoveredCountRef.current
      const next = Math.min(DEMO_CATALOG.length, prev + 3)
      const newlyDiscovered = DEMO_CATALOG.slice(prev, next)

      discoveredCountRef.current = next
      setDiscoveredCount(next)
      setSelectedIds((sel) => {
        const updated = new Set(sel)
        for (const item of newlyDiscovered) {
          updated.add(item.id)
        }
        return updated
      })

      if (next >= DEMO_CATALOG.length) {
        clearScanTimer()
        setScanPhase("complete")
      }
    }, 650)
  }

  const pauseScan = () => {
    clearScanTimer()
    setScanPhase("paused")
  }

  const toggleItem = (id: string, index: number, shiftKey: boolean) => {
    if (exportPhase !== "idle" && exportPhase !== "completed") return

    setSelectedIds((prev) => {
      const next = new Set(prev)
      const targetSelected = !next.has(id)

      if (shiftKey && lastClickedIdx !== null && lastClickedIdx !== index) {
        const start = Math.min(lastClickedIdx, index)
        const end = Math.max(lastClickedIdx, index)
        for (let i = start; i <= end; i++) {
          const item = filteredItems[i]
          if (!item) continue
          if (targetSelected) next.add(item.id)
          else next.delete(item.id)
        }
      } else {
        if (targetSelected) next.add(id)
        else next.delete(id)
      }
      return next
    })
    setLastClickedIdx(index)
  }

  const setAllFilteredSelection = (select: boolean) => {
    if (exportPhase !== "idle" && exportPhase !== "completed") return
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const item of filteredItems) {
        if (select) next.add(item.id)
        else next.delete(item.id)
      }
      return next
    })
  }

  const handleSimulatedExport = () => {
    const count = qualitySummary.downloadable
    if (count === 0) return

    clearExportTimers()
    setExportPhase("downloading")
    setExportCompletedCount(0)

    const stepMs = Math.max(85, Math.min(180, Math.round(900 / count)))
    for (let i = 1; i <= count; i++) {
      const t = setTimeout(() => {
        setExportCompletedCount(i)
      }, i * stepMs)
      exportTimersRef.current.push(t)
    }

    const zipStart = count * stepMs + 120
    exportTimersRef.current.push(
      setTimeout(() => setExportPhase("zipping"), zipStart),
      setTimeout(() => setExportPhase("saving"), zipStart + 360),
      setTimeout(() => setExportPhase("completed"), zipStart + 760)
    )
  }

  const workflowStep =
    exportPhase === "completed"
      ? 5
      : exportPhase !== "idle"
        ? 4
        : qualityPreset !== "best" || outputFormat !== "original"
          ? 3
          : scanPhase === "complete" || discoveredCount > 6
            ? 2
            : 1

  const isExportBusy =
    exportPhase === "downloading" || exportPhase === "zipping" || exportPhase === "saving"

  const exportProgressPct =
    exportPhase === "completed"
      ? 100
      : exportPhase === "saving"
        ? 95
        : exportPhase === "zipping"
          ? 88
          : qualitySummary.downloadable > 0
            ? Math.round((exportCompletedCount / qualitySummary.downloadable) * 82)
            : 0

  const exportStatusText =
    exportPhase === "downloading"
      ? `Downloading ${exportCompletedCount} of ${qualitySummary.downloadable}`
      : exportPhase === "zipping"
        ? "Preparing ZIP..."
        : exportPhase === "saving"
          ? "Saving ZIP..."
          : exportPhase === "completed"
            ? `Download completed — ${qualitySummary.downloadable} thumbnails (${FORMAT_LABELS[outputFormat]}) + index.csv`
            : ""

  const csvSampleLines = useMemo(() => {
    const rows = discoveredItems
      .filter((i) => selectedIds.has(i.id) && (filterType === "all" || i.contentType === filterType))
      .slice(0, 4)
      .map((item, idx) => {
        const ev = evaluateDemoQuality(item, qualityPreset, allowFallback)
        if (!ev.ok || !ev.variant) return null
        const ext = outputFormat === "original" ? "jpg" : outputFormat
        return `${String(idx + 1).padStart(3, "0")},${item.id},${item.contentType},${ev.variant.width}x${ev.variant.height},${ev.usedFallback ? "fallback" : "native"},${ext}`
      })
      .filter(Boolean)
    return ["index,video_id,type,resolution,match,format", ...rows]
  }, [discoveredItems, selectedIds, filterType, qualityPreset, allowFallback, outputFormat])

  return (
    <section id="showcase" className="py-24 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#F87171] mb-3">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Interactive Product Simulation</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-balance">
            Experience full-channel extraction before you install.
          </h2>
          <p className="mt-3 text-base text-muted-foreground leading-relaxed">
            Scan a simulated YouTube channel, filter Videos, Shorts, and Live streams, switch quality
            presets to see verified fallback badges update live, and run a local ZIP export.
          </p>
        </div>

        <div className="shrink-0 self-start md:self-end">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-card text-xs text-muted-foreground">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" aria-hidden="true" />
            Interactive demo with sample channel data
          </span>
        </div>
      </div>

      {/* Interactive Step Indicator */}
      <ol
        aria-label="Workflow steps"
        className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-6 text-xs"
      >
        {[
          { step: 1, label: "Open Channel" },
          { step: 2, label: "Auto-Scroll Scan" },
          { step: 3, label: "Select & Quality" },
          { step: 4, label: "Build Local ZIP" },
          { step: 5, label: "Download Ready" },
        ].map((item) => {
          const done = workflowStep > item.step
          const active = workflowStep === item.step
          return (
            <li
              key={item.step}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors ${
                active
                  ? "border-white/25 bg-white/[0.06] text-foreground font-semibold"
                  : done
                    ? "border-emerald-500/30 bg-emerald-500/[0.06] text-emerald-300"
                    : "border-border bg-card text-muted-foreground"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full text-[10px] font-mono font-bold inline-flex items-center justify-center shrink-0 ${
                  done
                    ? "bg-emerald-500 text-zinc-950"
                    : active
                      ? "bg-foreground text-background"
                      : "bg-white/8 text-muted-foreground"
                }`}
              >
                {done ? <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" /> : item.step}
              </span>
              <span className="truncate">{item.label}</span>
            </li>
          )
        })}
      </ol>

      {/* Main Interactive Extension Workbench */}
      <div className="rounded-2xl border border-white/12 bg-card shadow-2xl overflow-hidden">
        {/* Top Control Bar */}
        <div className="p-4 sm:p-5 border-b border-border bg-[#0D0D10] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark size="md" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm text-foreground">StudioCraft Channel</span>
                <span className="text-xs font-mono text-muted-foreground">@StudioCraft</span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    scanPhase === "scanning"
                      ? "bg-[#DC2626]/15 text-[#F87171]"
                      : scanPhase === "complete"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : scanPhase === "paused"
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-white/8 text-muted-foreground"
                  }`}
                >
                  {scanPhase === "scanning" && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] animate-scan-pulse" />
                  )}
                  {scanPhase === "scanning"
                    ? "Scanning channel..."
                    : scanPhase === "complete"
                      ? "End of feed reached"
                      : scanPhase === "paused"
                        ? "Paused"
                        : "Initial view loaded"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                Discovered <strong className="text-foreground">{discoveredCount}</strong> of{" "}
                {DEMO_CATALOG.length} sample items ·{" "}
                <strong className="text-foreground">{qualitySummary.selected}</strong> selected
              </p>
            </div>
          </div>

          {/* Persistent Scanner Lifecycle Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {scanPhase === "scanning" ? (
              <Button size="sm" variant="secondary" onClick={pauseScan}>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                Pause Scanning
              </Button>
            ) : scanPhase === "paused" ? (
              <Button size="sm" onClick={() => startChannelScan(false)}>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Resume Scanning
              </Button>
            ) : discoveredCount < DEMO_CATALOG.length ? (
              <Button size="sm" onClick={() => startChannelScan(false)}>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Scan Entire Channel
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => startChannelScan(true)}>
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Scan Again
              </Button>
            )}

            <Button
              size="sm"
              variant="ghost"
              onClick={() => setAllFilteredSelection(true)}
              disabled={isExportBusy}
            >
              <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
              Select All
            </Button>

            <Button
              size="sm"
              variant="ghost"
              onClick={() => setAllFilteredSelection(false)}
              disabled={isExportBusy}
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              Deselect All
            </Button>
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="px-4 sm:px-5 py-3 border-b border-border bg-[#111114] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto" role="tablist" aria-label="Filter sample content type">
            {(
              [
                { id: "all", label: "All", count: countsByType.all },
                { id: "videos", label: "Videos", count: countsByType.videos },
                { id: "shorts", label: "Shorts", count: countsByType.shorts },
                { id: "streams", label: "Live", count: countsByType.streams },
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
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                    active
                      ? "bg-foreground text-background"
                      : "bg-white/[0.04] text-muted-foreground hover:text-foreground hover:bg-white/[0.08]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[10px] opacity-75">{tab.count}</span>
                </button>
              )
            })}
          </div>

          <div className="relative sm:w-64">
            <Search
              className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title or video ID..."
              aria-label="Filter simulated thumbnails by title or video ID"
              className="w-full h-8 pl-8 pr-3 rounded-lg bg-[#0A0A0D] border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-white/30"
            />
          </div>
        </div>

        {/* Thumbnail Grid */}
        <div className="p-4 sm:p-5 bg-[#0A0A0D]">
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No simulated thumbnails match &ldquo;{searchQuery}&rdquo;. Try clearing the search filter.
            </div>
          ) : (
            <div
              role="group"
              aria-label="Simulated YouTube channel thumbnails"
              className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5"
            >
              {filteredItems.map((video, idx) => {
                const isSelected = selectedIds.has(video.id)
                const ev = evaluateDemoQuality(video, qualityPreset, allowFallback)

                return (
                  <div
                    key={video.id}
                    role="checkbox"
                    tabIndex={0}
                    aria-checked={isSelected}
                    aria-label={`${video.title} (${ev.badge})`}
                    onClick={(e) => toggleItem(video.id, idx, e.shiftKey)}
                    onKeyDown={(e) => {
                      if (e.key === " " || e.key === "Enter") {
                        e.preventDefault()
                        toggleItem(video.id, idx, e.shiftKey)
                      }
                    }}
                    className={`group text-left rounded-xl border overflow-hidden bg-[#121216] transition-all cursor-pointer select-none ${
                      isSelected
                        ? "border-[#DC2626] ring-1 ring-[#DC2626]/30"
                        : "border-border opacity-55 hover:opacity-80"
                    }`}
                  >
                    {/* Realistic Illustrated Thumbnail Card */}
                    <div
                      className={`relative aspect-video bg-gradient-to-br ${video.accent} p-3 flex flex-col justify-between overflow-hidden`}
                    >
                      {/* Subtle geometric composition */}
                      <div className="flex items-start justify-between gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-black/65 border border-white/10 text-[10px] font-semibold text-white/90">
                          {video.accentBadge}
                        </span>

                        {/* Exact ThumbBatch checkmark behavior: filled ONLY when selected */}
                        <span
                          aria-hidden="true"
                          className={`w-5 h-5 rounded-[5px] border flex items-center justify-center transition-colors ${
                            isSelected
                              ? "bg-[#DC2626] border-[#DC2626] text-white"
                              : "bg-black/45 border-white/75 text-transparent"
                          }`}
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      </div>

                      {/* Mock graphic bar representing creator artwork */}
                      <div className="my-auto py-1">
                        <div className="text-[11px] font-bold tracking-tight text-white/95 line-clamp-1">
                          {video.category.toUpperCase()}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className="h-1 w-10 rounded-full bg-white/40" />
                          <span className="h-1 w-5 rounded-full bg-white/20" />
                        </div>
                      </div>

                      {/* Bottom duration + verified pixel dimension pill */}
                      <div className="flex items-center justify-between gap-1">
                        <span className="px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-zinc-200">
                          {video.duration}
                        </span>

                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold text-white ${
                            !ev.ok
                              ? "bg-[#DC2626]"
                              : ev.usedFallback
                                ? "bg-amber-600"
                                : "bg-black/80"
                          }`}
                        >
                          {ev.badge}
                        </span>
                      </div>
                    </div>

                    <div className="px-3 py-2.5">
                      <p className="text-xs font-semibold text-foreground line-clamp-1">
                        {video.title}
                      </p>
                      <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                        {video.id} · {video.contentType === "streams" ? "Live" : video.contentType === "shorts" ? "Short" : "Video"}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {discoveredCount < DEMO_CATALOG.length && scanPhase !== "scanning" && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => startChannelScan(false)}
                className="text-xs font-semibold text-muted-foreground hover:text-foreground underline underline-offset-4 cursor-pointer"
              >
                {DEMO_CATALOG.length - discoveredCount} more videos available below fold — click Scan Entire Channel to auto-scroll
              </button>
            </div>
          )}
        </div>

        {/* Sticky Quality, Format & Export Controls Footer */}
        <div className="p-4 sm:p-5 border-t border-border bg-[#0D0D10] space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label htmlFor="demo-quality" className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Thumbnail Quality
              </label>
              <select
                id="demo-quality"
                value={qualityPreset}
                onChange={(e) => {
                  setQualityPreset(e.target.value as QualityPreset)
                  setExportPhase("idle")
                }}
                className="w-full h-9 px-3 rounded-lg bg-[#16161B] border border-border text-xs font-medium text-foreground cursor-pointer"
              >
                {Object.entries(QUALITY_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="demo-format" className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Output Format
              </label>
              <select
                id="demo-format"
                value={outputFormat}
                onChange={(e) => {
                  setOutputFormat(e.target.value as OutputFormat)
                  setExportPhase("idle")
                }}
                className="w-full h-9 px-3 rounded-lg bg-[#16161B] border border-border text-xs font-medium text-foreground cursor-pointer"
              >
                {Object.entries(FORMAT_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
              <label
                className={`inline-flex items-center gap-2 text-xs cursor-pointer select-none ${
                  qualityPreset === "best" ? "text-muted-foreground/50" : "text-muted-foreground"
                }`}
              >
                <input
                  type="checkbox"
                  checked={allowFallback}
                  disabled={qualityPreset === "best"}
                  onChange={(e) => {
                    setAllowFallback(e.target.checked)
                    setExportPhase("idle")
                  }}
                  className="accent-[#DC2626] rounded"
                />
                <span>Fallback to lower quality if unavailable</span>
              </label>

              <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                Est. ~{(qualitySummary.totalKb / 1024).toFixed(2)} MB
              </span>
            </div>
          </div>

          {/* Honest Quality Breakdown Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <span>
                <strong className="text-foreground">{qualitySummary.nativeMatch}</strong> native match
              </span>
              {qualitySummary.fallback > 0 && (
                <span className="text-amber-300 font-medium">
                  {qualitySummary.fallback} require fallback
                </span>
              )}
              {qualitySummary.skipped > 0 && (
                <span className="text-[#F87171] font-medium">
                  {qualitySummary.skipped} skipped (fallback off)
                </span>
              )}
            </div>

            <span className="text-[11px] text-muted-foreground">
              Tip: Hold <kbd className="px-1.5 py-0.5 rounded bg-white/8 text-foreground font-mono text-[10px]">Shift</kbd> + click to select a range
            </span>
          </div>

          {/* Live Export Progress & Feedback */}
          {exportPhase !== "idle" && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-border bg-[#131318] p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className={
                    exportPhase === "completed"
                      ? "text-emerald-300 font-semibold"
                      : "text-foreground font-medium"
                  }
                >
                  {exportStatusText}
                </span>
                <span className="font-mono text-muted-foreground tabular-nums">
                  {exportProgressPct}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    exportPhase === "completed" ? "bg-emerald-500" : "bg-[#DC2626]"
                  }`}
                  style={{ width: `${exportProgressPct}%` }}
                />
              </div>

              {exportPhase === "completed" && (
                <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span className="font-mono">
                    StudioCraft_{filterType}_{qualityPreset}.zip · ZipPassThrough (STORE)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCsvPreview((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-foreground font-medium underline underline-offset-4 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                    {showCsvPreview ? "Hide index.csv preview" : "Preview included index.csv"}
                  </button>
                </div>
              )}

              {showCsvPreview && exportPhase === "completed" && (
                <pre className="mt-2 p-2.5 rounded-lg bg-[#09090B] border border-border text-[11px] font-mono text-zinc-300 overflow-x-auto leading-relaxed">
                  {csvSampleLines.join("\n")}
                </pre>
              )}
            </div>
          )}

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Button
              size="lg"
              onClick={handleSimulatedExport}
              disabled={qualitySummary.downloadable === 0 || isExportBusy}
              className="flex-1 h-11 text-sm"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {isExportBusy
                ? exportStatusText
                : `Download ${qualitySummary.downloadable} ${
                    qualitySummary.downloadable === 1 ? "thumbnail" : "thumbnails"
                  } — ${QUALITY_LABELS[qualityPreset]}`}
            </Button>

            {exportPhase === "completed" && (
              <Button
                size="lg"
                variant="outline"
                onClick={() => {
                  setExportPhase("idle")
                  setShowCsvPreview(false)
                }}
                className="h-11"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Reset Export
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
