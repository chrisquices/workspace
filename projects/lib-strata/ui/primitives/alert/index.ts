import { cva, type VariantProps } from "#ui/utils.js";

export { default as Alert } from "#ui/primitives/alert/Alert.vue";

export { default as AlertDescription } from "#ui/primitives/alert/AlertDescription.vue";

export { default as AlertTitle } from "#ui/primitives/alert/AlertTitle.vue";

const tintedAlertClasses = "bg-(image:--noise-texture) bg-size-[180px_180px] *:data-[slot=alert-description]:text-current/90";

export const alertVariants = cva(
    "relative w-full rounded-lg border p-6 text-sm grid has-[>svg]:grid-cols-[calc(var(--spacing)*4)_1fr] grid-cols-[0_1fr] has-[>svg]:gap-x-3 gap-y-2 items-start [&>svg]:size-4 [&>svg]:translate-y-0.5 [&>svg]:text-current",
    {
        variants: {
            variant: {
                primary: [tintedAlertClasses, "border-primary/40 bg-[color:color-mix(in_oklab,var(--primary)_20%,var(--surface))] text-[color:color-mix(in_oklab,var(--primary)_75%,var(--foreground))]"],
                secondary: [tintedAlertClasses, "border-secondary/40 bg-[color:color-mix(in_oklab,var(--secondary)_20%,var(--surface))] text-[color:color-mix(in_oklab,var(--secondary)_75%,var(--foreground))]"],
                success: [tintedAlertClasses, "border-success/40 bg-[color:color-mix(in_oklab,var(--success)_20%,var(--surface))] text-[color:color-mix(in_oklab,var(--success)_75%,var(--foreground))]"],
                info: [tintedAlertClasses, "border-info/40 bg-[color:color-mix(in_oklab,var(--info)_20%,var(--surface))] text-[color:color-mix(in_oklab,var(--info)_75%,var(--foreground))]"],
                warning: [tintedAlertClasses, "border-warning/40 bg-[color:color-mix(in_oklab,var(--warning)_20%,var(--surface))] text-[color:color-mix(in_oklab,var(--warning)_75%,var(--foreground))]"],
                destructive: [tintedAlertClasses, "border-destructive/40 bg-[color:color-mix(in_oklab,var(--destructive)_20%,var(--surface))] text-[color:color-mix(in_oklab,var(--destructive)_50%,var(--foreground))]"],
                link: "bg-transparent border-transparent text-foreground [&>svg]:text-current *:data-[slot=alert-description]:text-foreground-muted",
            },
        },
        defaultVariants: {
            variant: "primary",
        },
    },
);

export type AlertVariants = VariantProps<typeof alertVariants>;
