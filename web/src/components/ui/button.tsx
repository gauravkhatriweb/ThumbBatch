import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cn } from "@/lib/utils"

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean
  variant?: "default" | "outline" | "ghost" | "link" | "secondary"
  size?: "default" | "sm" | "lg" | "icon"
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"

    const variants = {
      default:
        "bg-primary text-primary-foreground hover:bg-neutral-200 shadow-xs",
      outline:
        "border border-white/15 bg-white/[0.02] text-foreground hover:bg-white/[0.07] hover:border-white/25",
      ghost:
        "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground",
      link: "text-foreground underline-offset-4 hover:underline",
      secondary:
        "bg-secondary text-secondary-foreground border border-border hover:bg-white/[0.08]",
    }

    const sizes = {
      default: "h-10 px-4 py-2",
      sm: "h-9 rounded-lg px-3.5 text-xs",
      lg: "h-11 rounded-lg px-6 text-sm",
      icon: "h-9 w-9 rounded-lg",
    }

    return (
      <Comp
        className={cn(
          "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer",
          variants[variant],
          sizes[size],
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button }
