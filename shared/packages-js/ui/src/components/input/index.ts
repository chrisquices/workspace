import { cva, type VariantProps } from "workspace-packages/ui/utils"

export { default as Input } from "./Input.vue"

export const inputSizes = {
  default: "h-control-height px-3",
  sm: "h-control-height-sm px-2",
} as const

export const inputVariants = cva(
  "file:text-foreground placeholder:text-foreground-muted selection:bg-primary selection:text-primary-foreground border-input-border w-full min-w-0 rounded-md border bg-input noise-texture solid-surface py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-input file:noise-texture file:solid-surface file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 aria-invalid:ring-destructive/20 aria-invalid:border-destructive",
  {
    variants: {
      size: inputSizes,
    },
    defaultVariants: {
      size: "default",
    },
  },
)

export type InputVariants = VariantProps<typeof inputVariants>
