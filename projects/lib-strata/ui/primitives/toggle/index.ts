import { cva, type VariantProps } from "#ui/utils.js";

export { default as Toggle } from "#ui/primitives/toggle/Toggle.vue";

const filledToggleClasses = "solid-surface noise-texture border shadow-sm hover:brightness-90 brightness-50 data-[state=on]:brightness-100";
const hoverSurfaceClasses = "hover:bg-secondary hover:solid-surface hover:noise-texture hover:border-secondary-foreground/7 hover:text-secondary-foreground";

export const toggleVariants = cva(
    "inline-flex items-center justify-center gap-1.5 rounded-md text-sm font-semibold disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0 focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 outline-none transition-[color,box-shadow] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive whitespace-nowrap",
    {
        variants: {
            variant: {
                primary: [filledToggleClasses, "bg-primary border-primary-foreground/7 text-primary-foreground"],
                secondary: [filledToggleClasses, "bg-secondary border-secondary-foreground/7 text-secondary-foreground"],
                accent: [filledToggleClasses, "bg-accent border-accent-foreground/7 text-accent-foreground"],
                success: [filledToggleClasses, "bg-success border-success-foreground/7 text-success-foreground"],
                info: [filledToggleClasses, "bg-info border-info-foreground/7 text-info-foreground"],
                warning: [filledToggleClasses, "bg-warning border-warning-foreground/7 text-warning-foreground"],
                destructive: [filledToggleClasses, "bg-destructive border-destructive-foreground/7 text-destructive-foreground"],
                outline: [
                    "border border-border bg-transparent text-foreground",
                    hoverSurfaceClasses,
                    "data-[state=on]:bg-secondary data-[state=on]:solid-surface data-[state=on]:noise-texture data-[state=on]:border-secondary-foreground/7 data-[state=on]:text-secondary-foreground",
                ],
                input: "text-foreground border border-input-border bg-input noise-texture solid-surface shadow-xs font-normal justify-start brightness-50 data-[state=on]:brightness-100",
                ghost: ["border border-transparent bg-transparent text-foreground brightness-50 data-[state=on]:brightness-100", hoverSurfaceClasses],
                link: "text-foreground border hover:text-foreground bg-transparent border-transparent hover:underline data-[state=on]:text-accent data-[state=on]:underline",
            },
            size: {
                '2xs': "h-control-height-2xs rounded-[4px] gap-1 px-1.5 has-[>svg]:px-1.5 text-xs [&_svg:not([class*='size-'])]:size-2.5",
                'icon-2xs': "size-control-height-2xs [&_svg:not([class*='size-'])]:size-2.5",
                'xs': "h-control-height-xs rounded-[6px] gap-1.5 px-2 has-[>svg]:px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
                'sm': "h-control-height-sm rounded-md gap-1.5 px-3 has-[>svg]:px-3 text-xs [&_svg:not([class*='size-'])]:size-3",
                'default': "h-control-height px-3 py-2 has-[>svg]:px-3",
                'lg': "h-control-height-lg rounded-md px-4 has-[>svg]:px-4",
                'xl': "h-control-height-xl rounded-md px-5 has-[>svg]:px-5",
                '2xl': "h-control-height-2xl rounded-md px-6 has-[>svg]:px-6",
                'icon-xs': "size-control-height-xs [&_svg:not([class*='size-'])]:size-3",
                'icon-sm': "size-control-height-sm [&_svg:not([class*='size-'])]:size-3",
                'icon': "size-control-height",
                'icon-lg': "size-control-height-lg",
                'icon-xl': "size-control-height-xl rounded-full",
                'icon-2xl': "size-control-height-2xl rounded-full",
            },
        },
        defaultVariants: {
            variant: "primary",
            size: "default",
        },
    },
);

export type ToggleVariants = VariantProps<typeof toggleVariants>;
