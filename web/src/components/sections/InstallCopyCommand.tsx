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
      // Keep text selectable for manual copy
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-full border border-charcoal bg-[#1A1A1A] pl-5 pr-2 py-1.5 shadow-[0_1px_0_0_rgba(245,240,230,0.06)_inset]">
      <code className="text-xs font-mono text-ivory/90 overflow-x-auto whitespace-nowrap">
        {command}
      </code>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Clone command copied" : "Copy git clone command"}
        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-medium shrink-0 transition-colors cursor-pointer ${
          copied
            ? "bg-crimson border-crimson text-ivory"
            : "bg-charcoal/80 hover:bg-charcoal border-ivory/15 hover:border-ivory/35 text-ivory"
        }`}
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-ivory" aria-hidden="true" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
            <span>Copy</span>
          </>
        )}
      </button>
    </div>
  )
}
