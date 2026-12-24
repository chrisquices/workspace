import { cva, type VariantProps } from "#ui/utils.js";

export { default as Empty } from "#ui/primitives/empty/Empty.vue";

export { default as EmptyContent } from "#ui/primitives/empty/EmptyContent.vue";

export { default as EmptyDescription } from "#ui/primitives/empty/EmptyDescription.vue";

export { default as EmptyHeader } from "#ui/primitives/empty/EmptyHeader.vue";

export { default as EmptyMedia } from "#ui/primitives/empty/EmptyMedia.vue";

export { default as EmptyTitle } from "#ui/primitives/empty/EmptyTitle.vue";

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
);

export type EmptyMediaVariants = VariantProps<typeof emptyMediaVariants>;
