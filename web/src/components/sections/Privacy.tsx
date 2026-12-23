import Link from "next/link"
import {
  ArrowUpRight,
  Check,
  Code2,
  EyeOff,
  FileCode2,
  FolderGit2,
  Lock,
  ServerOff,
  ShieldCheck,
  UserX,
} from "lucide-react"
import { Button } from "@/components/ui/button"

const PRIVACY_PILLARS = [
  {
    icon: ServerOff,
    title: "Zero backend servers",
    description:
      "Every thumbnail fetch goes straight from your browser to YouTube's public image CDN (i.ytimg.com). Nothing is proxied or stored remotely.",
  },
  {
    icon: EyeOff,
    title: "No analytics or tracking",
    description:
      "No telemetry SDKs, no browsing history logging, and no external network calls outside youtube.com and i.ytimg.com.",
  },
  {
    icon: UserX,
    title: "No account & free forever",
    description:
      "MIT-licensed open source software. No subscriptions, no paid tiers, no credit cards, and no artificial 50-video walls.",
  },
  {
    icon: Lock,
    title: "Scoped MV3 permissions",
    description:
      "Never requests <all_urls>, broad tabs history, or cookies. Host permissions are strictly limited to YouTube and ytimg.com.",
  },
]

const REPO_MODULES = [
  { path: "src/manifest.json", role: "Manifest V3 configuration & scoped YouTube permissions" },
  { path: "src/background.js", role: "Persistent MV3 coordinator, session recovery & download lifecycle" },
  { path: "src/channel-scanner.js", role: "Adaptive MutationObserver auto-scroller for Videos, Shorts & Live" },
  { path: "src/sidepanel.js", role: "Virtualized 2-column grid, search, filters & keyboard navigation" },
  { path: "src/offscreen.js", role: "64 MB LRU cache, format conversion & streaming fflate ZIP engine" },
  { path: "src/lib/*", role: "Pure modules: YouTube parser, binary image verifier, quality resolver" },
  { path: "tests/*", role: "42 automated Node.js unit, DOM fixture, performance & security tests" },
]

const PERMISSION_BADGES = [
  { name: "activeTab & scripting", detail: "Inject scanner on demand" },
  { name: "sidePanel & offscreen", detail: "Persistent scan & local ZIP" },
  { name: "downloads", detail: "Save files & verify completion" },
  { name: "clipboardWrite", detail: "Copy PNG + escaped link" },
  { name: "storage & alarms", detail: "Local settings & MV3 recovery" },
]

export function Privacy() {
  return (
    <section id="privacy" className="py-24 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      <div className="rounded-3xl border border-white/12 bg-card overflow-hidden">
        {/* Header */}
        <div className="p-6 sm:p-10 lg:p-14 border-b border-border flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-400 mb-3">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Privacy, Architecture &amp; Open Source</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-balance">
              Private by architecture. Free forever.
            </h2>
            <p className="mt-4 text-base text-muted-foreground leading-relaxed">
              You shouldn&apos;t have to trust a black-box browser extension. ThumbBatch runs
              entirely on your machine, costs <strong className="text-foreground">$0</strong> with
              no paid upgrades, and publishes every line under the MIT License.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Button size="lg" variant="outline" asChild>
              <Link
                href="https://github.com/gauravkhatriweb/ThumbBatch"
                target="_blank"
                rel="noopener noreferrer"
              >
                <FolderGit2 className="w-4 h-4" aria-hidden="true" />
                Inspect Source on GitHub
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        {/* 4 Privacy & Free Pillars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border border-b border-border">
          {PRIVACY_PILLARS.map((pillar) => (
            <div key={pillar.title} className="p-6 sm:p-7 flex flex-col gap-3">
              <div className="w-9 h-9 rounded-lg bg-white/[0.04] border border-border flex items-center justify-center text-zinc-200">
                <pillar.icon className="w-4 h-4" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-foreground">{pillar.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{pillar.description}</p>
            </div>
          ))}
        </div>

        {/* Engineering Transparency Grid: Real Repository Map + Scoped Permissions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border bg-[#0C0C0F]">
          {/* Real Repository Structure (replaces inaccurate v1 mockup) */}
          <div className="lg:col-span-7 p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2 mb-5">
              <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
                <Code2 className="w-4 h-4 text-zinc-300" aria-hidden="true" />
                <span>
                  <strong className="text-foreground">gauravkhatriweb</strong> /{" "}
                  <strong className="text-foreground">ThumbBatch</strong>
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-border text-[11px] font-mono text-zinc-300">
                MIT License
              </span>
            </div>

            <ul className="space-y-2">
              {REPO_MODULES.map((mod) => (
                <li
                  key={mod.path}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4 px-3 py-2 rounded-lg bg-[#121216] border border-border/80 text-xs"
                >
                  <span className="inline-flex items-center gap-2 font-mono font-semibold text-foreground shrink-0">
                    <FileCode2 className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
                    {mod.path}
                  </span>
                  <span className="text-muted-foreground sm:text-right">{mod.role}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Permissions & Zero-Cost Guarantee */}
          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-foreground mb-1">
                Exact Manifest V3 Permissions
              </h3>
              <p className="text-xs text-muted-foreground mb-4">
                Only what Chrome needs to scan YouTube tabs and save files locally:
              </p>

              <ul className="space-y-2.5">
                {PERMISSION_BADGES.map((perm) => (
                  <li key={perm.name} className="flex items-start gap-2.5 text-xs">
                    <Check
                      className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      <code className="font-mono text-foreground font-semibold">{perm.name}</code>{" "}
                      <span className="text-muted-foreground">— {perm.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-border bg-[#121216] p-4 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Pricing
                </span>
                <span className="text-2xl font-extrabold tracking-tight text-foreground">
                  $0 <span className="text-xs font-medium text-muted-foreground">forever</span>
                </span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                No pro tier, no watermarks, no usage quotas, and a single audited vendored library
                (<code className="font-mono text-zinc-300">fflate.min.js</code>, SHA-256 verified in{" "}
                <code className="font-mono text-zinc-300">THIRD_PARTY_LICENSES.md</code>).
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
