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
    <div className="flex items-center justify-between gap-3 rounded-full border border-steel-blue/30 bg-deep-space/75 pl-5 pr-2 py-1.5 shadow-[0_1px_0_0_rgba(253,240,213,0.08)_inset]">
      <code className="text-xs font-mono text-papaya-whip/90 overflow-x-auto whitespace-nowrap">
        {command}
      </code>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Clone command copied" : "Copy git clone command"}
        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-medium shrink-0 transition-colors cursor-pointer ${
          copied
            ? "bg-flag-red border-flag-red text-papaya-whip"
            : "bg-steel-blue/15 hover:bg-steel-blue/25 border-steel-blue/35 text-papaya-whip"
        }`}
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-papaya-whip" aria-hidden="true" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5 text-steel-blue" aria-hidden="true" />
            <span>Copy</span>
          </>
        )}
      </button>
    </div>
  )
}
