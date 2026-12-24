export const filledControlHoverClasses = "hover:shadow-sm hover:[&:not(.noise-texture)]:bg-(image:--noise-texture) hover:[&:not(.noise-texture)]:bg-size-[180px_180px]";

export const transparentControlHoverClasses = "hover:bg-transparent hover:bg-none hover:text-foreground hover:shadow-none hover:[&.solid-surface::before]:hidden hover:[&.solid-surface::after]:hidden";

const filledControlHoverVariants = {
    primary: [filledControlHoverClasses, "hover:bg-primary hover:border-primary-foreground/7 hover:text-primary-foreground"],
    secondary: [filledControlHoverClasses, "hover:bg-secondary hover:border-secondary-foreground/7 hover:text-secondary-foreground"],
    accent: [filledControlHoverClasses, "hover:bg-accent hover:border-accent-foreground/7 hover:text-accent-foreground"],
    success: [filledControlHoverClasses, "hover:bg-success hover:border-success-foreground/7 hover:text-success-foreground"],
    info: [filledControlHoverClasses, "hover:bg-info hover:border-info-foreground/7 hover:text-info-foreground"],
    warning: [filledControlHoverClasses, "hover:bg-warning hover:border-warning-foreground/7 hover:text-warning-foreground"],
    destructive: [filledControlHoverClasses, "hover:bg-destructive hover:border-destructive-foreground/7 hover:text-destructive-foreground"],
};

export const filledControlVariants = Object.keys(filledControlHoverVariants) as (keyof typeof filledControlHoverVariants)[];

export const controlHoverVariants = {
    primary: filledControlHoverVariants.primary,
    secondary: filledControlHoverVariants.secondary,
    accent: filledControlHoverVariants.accent,
    success: filledControlHoverVariants.success,
    info: filledControlHoverVariants.info,
    warning: filledControlHoverVariants.warning,
    destructive: filledControlHoverVariants.destructive,
    ghost: [transparentControlHoverClasses, "hover:border-transparent"],
    link: [transparentControlHoverClasses, "hover:border-transparent"],
};
