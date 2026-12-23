"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"

interface InstallCopyCommandProps {
  command: string
}

export function InstallCopyCommand({ command }: InstallCopyCommandProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Fallback: leave command selectable for manual copy
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-[#0A0A0D] px-3.5 py-2.5">
      <code className="text-xs font-mono text-zinc-200 overflow-x-auto whitespace-nowrap">
        {command}
      </code>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Clone command copied" : "Copy git clone command"}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-foreground shrink-0 transition-colors cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5 text-zinc-300" aria-hidden="true" />
            <span>Copy</span>
          </>
        )}
      </button>
    </div>
  )
}
