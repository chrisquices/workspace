import {cva, type VariantProps} from "@/lib/ui"

export { default as Empty } from "@/components/primitives/empty/Empty.vue"

export { default as EmptyContent } from "@/components/primitives/empty/EmptyContent.vue"

export { default as EmptyDescription } from "@/components/primitives/empty/EmptyDescription.vue"

export { default as EmptyHeader } from "@/components/primitives/empty/EmptyHeader.vue"

export { default as EmptyMedia } from "@/components/primitives/empty/EmptyMedia.vue"

export { default as EmptyTitle } from "@/components/primitives/empty/EmptyTitle.vue"

export const emptyMediaVariants = cva(
  "mb-2 flex shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        icon: "bg-surface-muted solid-surface noise-texture text-foreground flex size-14 shrink-0 items-center justify-center rounded-lg [&_svg:not([class*='size-'])]:size-8",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
)

export type EmptyMediaVariants = VariantProps<typeof emptyMediaVariants>
