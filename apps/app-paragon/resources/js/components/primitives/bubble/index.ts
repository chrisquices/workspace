import {cva, type VariantProps} from "@/lib/ui"

export {default as Bubble} from "@/components/primitives/bubble/Bubble.vue"

export {default as BubbleContent} from "@/components/primitives/bubble/BubbleContent.vue"

export {default as BubbleGroup} from "@/components/primitives/bubble/BubbleGroup.vue"

export {default as BubbleReactions} from "@/components/primitives/bubble/BubbleReactions.vue"

const filledBubbleContentClasses = "*:data-[slot=bubble-content]:border *:data-[slot=bubble-content]:bg-(image:--noise-texture) *:data-[slot=bubble-content]:bg-size-[180px_180px] [&>[data-slot=bubble-content]:is(button,a):hover]:brightness-90"
const reactionTextureClasses = "bg-(image:--noise-texture) bg-size-[180px_180px]"

export const bubbleVariants = cva(
    "gap-1 data-[align=end]:self-end max-w-[80%] data-[variant=ghost]:max-w-full group-data-[align=end]/message:self-end group/bubble relative flex w-fit min-w-0 flex-col",
    {
        variants: {
            variant: {
                primary: [filledBubbleContentClasses, "*:data-[slot=bubble-content]:bg-primary *:data-[slot=bubble-content]:border-primary-foreground/7 *:data-[slot=bubble-content]:text-primary-foreground"],
                secondary: [filledBubbleContentClasses, "*:data-[slot=bubble-content]:bg-secondary *:data-[slot=bubble-content]:border-secondary-foreground/7 *:data-[slot=bubble-content]:text-secondary-foreground"],
                success: [filledBubbleContentClasses, "*:data-[slot=bubble-content]:bg-success *:data-[slot=bubble-content]:border-success-foreground/7 *:data-[slot=bubble-content]:text-success-foreground"],
                info: [filledBubbleContentClasses, "*:data-[slot=bubble-content]:bg-info *:data-[slot=bubble-content]:border-info-foreground/7 *:data-[slot=bubble-content]:text-info-foreground"],
                warning: [filledBubbleContentClasses, "*:data-[slot=bubble-content]:bg-warning *:data-[slot=bubble-content]:border-warning-foreground/7 *:data-[slot=bubble-content]:text-warning-foreground"],
                destructive: [filledBubbleContentClasses, "*:data-[slot=bubble-content]:bg-destructive *:data-[slot=bubble-content]:border-destructive-foreground/7 *:data-[slot=bubble-content]:text-destructive-foreground"],
                link: "*:data-[slot=bubble-content]:bg-transparent *:data-[slot=bubble-content]:border-transparent *:data-[slot=bubble-content]:text-foreground *:data-[slot=bubble-content]:underline-offset-4 [&>[data-slot=bubble-content]:is(button,a):hover]:underline",
            }
        },
        defaultVariants: {
            variant: "primary",
        },
    },
)

export type BubbleVariants = VariantProps<typeof bubbleVariants>

export const bubbleReactionsVariants = cva(
    "rounded-full shadow-surface! ring-1 shrink-0 gap-1 px-1.5 py-0.5 has-[button]:p-0 text-sm absolute z-10 flex w-fit items-center justify-center",
    {
        variants: {
            variant: {
                primary: [reactionTextureClasses, "bg-primary text-primary-foreground ring-primary"],
                secondary: [reactionTextureClasses, "bg-secondary text-secondary-foreground ring-secondary"],
                accent: [reactionTextureClasses, "bg-accent text-accent-foreground ring-accent"],
                success: [reactionTextureClasses, "bg-success text-success-foreground ring-success"],
                info: [reactionTextureClasses, "bg-info text-info-foreground ring-info"],
                warning: [reactionTextureClasses, "bg-warning text-warning-foreground ring-warning"],
                destructive: [reactionTextureClasses, "bg-destructive text-destructive-foreground ring-destructive"],
            },
            side: {
                top: "top-0 -translate-y-3/4",
                bottom: "bottom-0 translate-y-3/4",
            },
            align: {
                start: "left-3",
                end: "right-3",
            },
        },
        defaultVariants: {
            variant: "primary",
            side: "bottom",
            align: "end",
        },
    },
)

export type BubbleReactionsVariants = VariantProps<typeof bubbleReactionsVariants>
