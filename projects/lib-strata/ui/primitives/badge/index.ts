import { cva, type VariantProps } from "#ui/utils.js";
import { controlHoverVariants, filledControlHoverClasses, filledControlVariants } from "#ui/primitives/control-hover-variants.js";

export { default as Badge } from "#ui/primitives/badge/Badge.vue";

const filledBadgeClasses = "solid-surface noise-texture shadow-sm";

export const badgeVariants = cva(
    "inline-flex cursor-default items-center justify-center rounded-full border font-medium w-fit whitespace-nowrap shrink-0 [a&]:cursor-pointer [button&]:cursor-pointer [&>svg]:pointer-events-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive transition-[color,box-shadow] overflow-hidden",
    {
        variants: {
            variant: {
                primary: [filledBadgeClasses, "bg-primary border-primary-foreground/7 text-primary-foreground"],
                secondary: [filledBadgeClasses, "bg-secondary border-secondary-foreground/7 text-secondary-foreground"],
                accent: [filledBadgeClasses, "bg-accent border-accent-foreground/7 text-accent-foreground"],
                success: [filledBadgeClasses, "bg-success border-success-foreground/7 text-success-foreground"],
                info: [filledBadgeClasses, "bg-info border-info-foreground/7 text-info-foreground"],
                warning: [filledBadgeClasses, "bg-warning border-warning-foreground/7 text-warning-foreground"],
                destructive: [filledBadgeClasses, "bg-destructive border-destructive-foreground/7 text-destructive-foreground"],
                neutral: [filledBadgeClasses, "bg-neutral border-neutral-foreground/7 text-neutral-foreground"],
                red: [filledBadgeClasses, "bg-red border-red-foreground/7 text-red-foreground"],
                orange: [filledBadgeClasses, "bg-orange border-orange-foreground/7 text-orange-foreground"],
                yellow: [filledBadgeClasses, "bg-yellow border-yellow-foreground/7 text-yellow-foreground"],
                green: [filledBadgeClasses, "bg-green border-green-foreground/7 text-green-foreground"],
                blue: [filledBadgeClasses, "bg-blue border-blue-foreground/7 text-blue-foreground"],
                purple: [filledBadgeClasses, "bg-purple border-purple-foreground/7 text-purple-foreground"],
                outline: "border-border bg-transparent text-foreground",
                ghost: "border-transparent bg-transparent text-foreground",
                link: "bg-transparent border-transparent text-foreground",
            },
            variantOnHover: {
                ghost: controlHoverVariants.ghost,
                primary: controlHoverVariants.primary,
                secondary: controlHoverVariants.secondary,
                accent: controlHoverVariants.accent,
                success: controlHoverVariants.success,
                info: controlHoverVariants.info,
                warning: controlHoverVariants.warning,
                destructive: controlHoverVariants.destructive,
                neutral: [filledControlHoverClasses, "hover:bg-neutral hover:border-neutral-foreground/7 hover:text-neutral-foreground"],
                red: [filledControlHoverClasses, "hover:bg-red hover:border-red-foreground/7 hover:text-red-foreground"],
                orange: [filledControlHoverClasses, "hover:bg-orange hover:border-orange-foreground/7 hover:text-orange-foreground"],
                yellow: [filledControlHoverClasses, "hover:bg-yellow hover:border-yellow-foreground/7 hover:text-yellow-foreground"],
                green: [filledControlHoverClasses, "hover:bg-green hover:border-green-foreground/7 hover:text-green-foreground"],
                blue: [filledControlHoverClasses, "hover:bg-blue hover:border-blue-foreground/7 hover:text-blue-foreground"],
                purple: [filledControlHoverClasses, "hover:bg-purple hover:border-purple-foreground/7 hover:text-purple-foreground"],
                link: [controlHoverVariants.link, "hover:underline"],
            },
            size: {
                'xs': "gap-1 px-1.5 py-0 text-2xs [&>svg]:size-2",
                'sm': "gap-1 px-1.5 py-0 text-xs [&>svg]:size-2.5",
                'default': "gap-1 px-2 py-0.5 text-xs [&>svg]:size-3",
                'lg': "gap-1.5 px-2.5 py-1 text-sm [&>svg]:size-3.5",
                'xl': "h-control-height-xl gap-2 px-3 text-base [&>svg]:size-4",
                '2xl': "h-control-height-2xl gap-2 px-4 text-base [&>svg]:size-5",
                'icon-xs': "size-4 p-0 text-2xs [&>svg]:size-2 rounded-[4px]",
                'icon-sm': "size-5 p-0 text-xs [&>svg]:size-2.5 rounded-xs",
                'icon': "size-6 p-0 text-xs [&>svg]:size-3 rounded-xs",
                'icon-lg': "size-8 p-0 text-sm [&>svg]:size-3.5",
                'icon-xl': "size-control-height-xl p-0 text-base [&>svg]:size-4",
                'icon-2xl': "size-control-height-2xl p-0 text-base [&>svg]:size-5",
            },
        },
        compoundVariants: [
            ...[
                ...filledControlVariants,
                ...["neutral", "red", "orange", "yellow", "green", "blue", "purple"] as const,
            ].map(function (variant) {
                return (({
                    variant: variant,
                    variantOnHover: null,
                    class: "[a&]:hover:brightness-90",
                }));
            }),
            {
                variant: "ghost",
                variantOnHover: null,
                class: "[a&]:hover:bg-secondary [a&]:hover:solid-surface [a&]:hover:noise-texture [a&]:hover:border-secondary-foreground/7 [a&]:hover:text-secondary-foreground [a&]:hover:brightness-90 [a&]:hover:shadow-sm",
            },
            {
                variant: "link",
                variantOnHover: null,
                class: "[a&]:hover:text-foreground [a&]:hover:underline",
            },
        ],
        defaultVariants: {
            variant: "primary",
            variantOnHover: null,
            size: "default",
        },
    },
);

export type BadgeVariants = VariantProps<typeof badgeVariants>;
