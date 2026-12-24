import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cn } from "@/lib/utils"

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean
  variant?: "default" | "cream" | "ocean" | "outline" | "ghost" | "link" | "secondary"
  size?: "default" | "sm" | "lg" | "icon"
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"

    const variants = {
      default: "btn-luxury-primary",
      cream: "btn-luxury-cream",
      ocean: "btn-luxury-ocean",
      outline: "btn-luxury-outline",
      ghost:
        "text-muted-foreground hover:text-foreground hover:bg-[#669BBC]/12 transition-colors",
      link: "text-foreground animated-underline",
      secondary:
        "bg-[#003049] text-[#FDF0D5] border border-[#669BBC]/30 hover:border-[#669BBC]/60 hover:bg-[#003A59] transition-all",
    }

    const sizes = {
      default: "h-10 px-5 py-2 rounded-full text-sm",
      sm: "h-9 px-4 rounded-full text-xs",
      lg: "h-12 px-7 rounded-full text-[15px]",
      icon: "h-9 w-9 rounded-full",
    }

    return (
      <Comp
        className={cn(
          "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium tracking-[-0.01em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer",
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
