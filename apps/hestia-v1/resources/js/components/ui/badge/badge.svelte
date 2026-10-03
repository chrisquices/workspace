<script lang="ts" module>
    import { type VariantProps, tv } from "tailwind-variants";

    export const badgeVariants = tv({
        base: "focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 aria-invalid:border-destructive inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border font-medium whitespace-nowrap transition-[color,box-shadow] focus-visible:ring-[3px] [&>svg]:pointer-events-none [&>svg]:size-3",
        variants: {
            variant: {
                default:
                    "bg-primary text-primary-foreground [a&]:hover:bg-primary/90 border-transparent",
                secondary:
                    "bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/90 border-transparent",
                destructive:
                    "bg-destructive [a&]:hover:bg-destructive/90 focus-visible:ring-destructive/20 border-transparent text-destructive-foreground",
                success:
                    "bg-success text-success-foreground [a&]:hover:bg-success/90 focus-visible:ring-success/20 border-success",
                outline: "text-text [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
            },
            size: {
                default: "px-2 py-0.5 text-xs",
                xs: "px-1.5 py-0 text-[10px]",
                sm: "px-2 py-0.5 text-xs",
                lg: "px-3 py-1 text-sm",
            },
        },
        defaultVariants: {
            variant: "default",
            size: "default",
        },
    });

    export type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];
    export type BadgeSize = VariantProps<typeof badgeVariants>["size"];
</script>

<script lang="ts">
    import type { HTMLAnchorAttributes } from "svelte/elements";
    import { cn, type WithElementRef } from '@/lib/utils';

    let {
        ref = $bindable(null),
        href,
        class: className,
        size = "default",
        variant = "default",
        children,
        ...restProps
    }: WithElementRef<HTMLAnchorAttributes> & {
        variant?: BadgeVariant;
        size?: BadgeSize;
    } = $props();
</script>

<svelte:element
    this={href ? "a" : "span"}
    bind:this={ref}
    data-slot="badge"
    {href}
    class={cn(badgeVariants({ variant, size }), className)}
    {...restProps}
>
    {@render children?.()}
</svelte:element>
