import {cva, type VariantProps} from "workspace-packages/ui/utils"

export {default as Button} from "#ui/components/button/Button.vue"

const filledButtonClasses = "solid-surface noise-texture border hover:brightness-90 shadow-sm"
const hoverSurfaceClasses = "hover:bg-secondary hover:solid-surface hover:noise-texture hover:border-secondary-foreground/7 hover:text-secondary-foreground hover:brightness-90 hover:shadow-sm"

export const buttonVariants = cva(
  "cursor-pointer inline-flex items-center justify-center gap-1.5 active:scale-95 active:brightness-90 whitespace-nowrap rounded-md text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        primary: [filledButtonClasses, "bg-primary border-primary-foreground/7 text-primary-foreground"],
        secondary: [filledButtonClasses, "bg-secondary border-secondary-foreground/7 text-secondary-foreground"],
        accent: [filledButtonClasses, "bg-accent border-accent-foreground/7 text-accent-foreground"],
        success: [filledButtonClasses, "bg-success border-success-foreground/7 text-success-foreground"],
        info: [filledButtonClasses, "bg-info border-info-foreground/7 text-info-foreground"],
        warning: [filledButtonClasses, "bg-warning border-warning-foreground/7 text-warning-foreground"],
        destructive: [filledButtonClasses, "bg-destructive border-destructive-foreground/7 text-destructive-foreground"],
        outline: ["border border-border bg-transparent text-foreground", hoverSurfaceClasses],
        input: [filledButtonClasses, "bg-input border-input-border text-foreground font-normal justify-start"],
        ghost: ["border border-transparent bg-transparent text-foreground", hoverSurfaceClasses],
        link: "text-foreground border hover:text-foreground bg-transparent border-transparent",
      },
      size: {
        "2xs": "h-control-height-2xs rounded-[4px] gap-1 px-1.5 has-[>svg]:px-1.5 text-xs [&_svg:not([class*='size-'])]:size-2.5",
        "xs": "h-control-height-xs rounded-[6px] gap-1.5 px-2 has-[>svg]:px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        "sm": "h-control-height-sm rounded-md gap-1.5 px-3 has-[>svg]:px-3 text-xs [&_svg:not([class*='size-'])]:size-3",
        "default": "h-control-height rounded-md px-4 py-2 has-[>svg]:px-4",
        "lg": "h-control-height-lg rounded-md px-4 has-[>svg]:px-4",
        "xl": "h-control-height-xl rounded-md px-5 has-[>svg]:px-5",
        "2xl": "h-control-height-2xl rounded-md px-6 has-[>svg]:px-6",
        "icon-2xs": "size-control-height-2xs [&_svg:not([class*='size-'])]:size-2.5 rounded-md",
        "icon-xs": "size-control-height-xs [&_svg:not([class*='size-'])]:size-3 rounded-md",
        "icon-sm": "size-control-height-sm [&_svg:not([class*='size-'])]:size-3.5 rounded-md",
        "icon": "size-control-height rounded-md [&_svg:not([class*='size-'])]:size-4",
        "icon-lg": "size-control-height-lg rounded-full [&_svg:not([class*='size-'])]:size-4.5",
        "icon-xl": "size-control-height-xl rounded-full [&_svg:not([class*='size-'])]:size-5",
        "icon-2xl": "size-control-height-2xl rounded-full [&_svg:not([class*='size-'])]:size-5.5",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
)

export type ButtonVariants = VariantProps<typeof buttonVariants>
