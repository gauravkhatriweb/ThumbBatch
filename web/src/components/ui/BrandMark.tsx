import { cn } from "@/lib/utils"

interface BrandMarkProps {
  size?: "sm" | "md" | "lg"
  className?: string
}

export function BrandMark({ size = "md", className }: BrandMarkProps) {
  const sizes = {
    sm: "w-6 h-6 rounded-[5px] text-[10px]",
    md: "w-8 h-8 rounded-[7px] text-xs",
    lg: "w-10 h-10 rounded-[9px] text-sm",
  }

  const barSizes = {
    sm: "bottom-[3px] left-[4px] right-[4px] h-[2px]",
    md: "bottom-[4px] left-[6px] right-[6px] h-[2.5px]",
    lg: "bottom-[5px] left-[7px] right-[7px] h-[3px]",
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex items-center justify-center bg-[#0D0D10] text-white font-extrabold tracking-tight border border-white/15 shrink-0 select-none",
        sizes[size],
        className
      )}
    >
      <span className="-translate-y-[1px]">TB</span>
      <span
        className={cn(
          "absolute rounded-full bg-[#DC2626]",
          barSizes[size]
        )}
      />
    </span>
  )
}
