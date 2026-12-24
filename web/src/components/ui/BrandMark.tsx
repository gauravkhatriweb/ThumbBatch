import { cn } from "@/lib/utils"

interface BrandMarkProps {
  size?: "sm" | "md" | "lg"
  className?: string
}

export function BrandMark({ size = "md", className }: BrandMarkProps) {
  const sizes = {
    sm: "w-6 h-6 rounded-[6px] text-[10px]",
    md: "w-8 h-8 rounded-[8px] text-xs",
    lg: "w-10 h-10 rounded-[10px] text-sm",
  }

  const barSizes = {
    sm: "bottom-[3.5px] left-[4.5px] right-[4.5px] h-[2px]",
    md: "bottom-[4.5px] left-[6px] right-[6px] h-[2px]",
    lg: "bottom-[5.5px] left-[7.5px] right-[7.5px] h-[2.5px]",
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex items-center justify-center bg-[#0D0E12] text-[#F4F1EC] font-bold tracking-tight border border-white/[0.14] shadow-[0_1px_0_0_rgba(244,241,236,0.08)_inset] shrink-0 select-none",
        sizes[size],
        className
      )}
    >
      <span className="-translate-y-[1px]">TB</span>
      <span
        className={cn(
          "absolute rounded-full bg-[#E5484D]",
          barSizes[size]
        )}
      />
    </span>
  )
}
