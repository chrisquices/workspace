import type { HTMLAttributes } from "vue"
import { cn, cva, type VariantProps } from "workspace-packages/ui/utils"

export interface SidebarProps {
  side?: "left" | "right"
  size?: "default" | "sm" | "icon"
  variant?: "sidebar" | "floating" | "inset"
  collapsible?: "offcanvas" | "icon" | "none"
  position?: "fixed" | "sticky"
  class?: HTMLAttributes["class"]
}

export { default as Sidebar } from "#ui/components/sidebar/Sidebar.vue"

export { default as SidebarActions } from "#ui/components/sidebar/SidebarActions.vue"

export { default as SidebarContent } from "#ui/components/sidebar/SidebarContent.vue"

export { default as SidebarFooter } from "#ui/components/sidebar/SidebarFooter.vue"

export { default as SidebarGroup } from "#ui/components/sidebar/SidebarGroup.vue"

export { default as SidebarGroupAction } from "#ui/components/sidebar/SidebarGroupAction.vue"

export { default as SidebarGroupContent } from "#ui/components/sidebar/SidebarGroupContent.vue"

export { default as SidebarGroupLabel } from "#ui/components/sidebar/SidebarGroupLabel.vue"

export { default as SidebarHeader } from "#ui/components/sidebar/SidebarHeader.vue"

export { default as SidebarInput } from "#ui/components/sidebar/SidebarInput.vue"

export { default as SidebarInset } from "#ui/components/sidebar/SidebarInset.vue"

export { default as SidebarMenu } from "#ui/components/sidebar/SidebarMenu.vue"

export { default as SidebarMenuAction } from "#ui/components/sidebar/SidebarMenuAction.vue"

export { default as SidebarMenuBadge } from "#ui/components/sidebar/SidebarMenuBadge.vue"

export { default as SidebarMenuButton } from "#ui/components/sidebar/SidebarMenuButton.vue"

export { default as SidebarMenuItem } from "#ui/components/sidebar/SidebarMenuItem.vue"

export { default as SidebarMenuSkeleton } from "#ui/components/sidebar/SidebarMenuSkeleton.vue"

export { default as SidebarMenuSub } from "#ui/components/sidebar/SidebarMenuSub.vue"

export { default as SidebarMenuSubButton } from "#ui/components/sidebar/SidebarMenuSubButton.vue"

export { default as SidebarMenuSubItem } from "#ui/components/sidebar/SidebarMenuSubItem.vue"

export { default as SidebarProvider } from "#ui/components/sidebar/SidebarProvider.vue"

export { default as SidebarRail } from "#ui/components/sidebar/SidebarRail.vue"

export { default as SidebarSeparator } from "#ui/components/sidebar/SidebarSeparator.vue"

export { default as SidebarTrigger } from "#ui/components/sidebar/SidebarTrigger.vue"

export { useSidebar } from "#ui/components/sidebar/utils"

const filledMenuButtonClasses = "solid-surface noise-texture border hover:brightness-90 shadow-sm"
const hoverSurfaceClasses = "hover:bg-secondary hover:solid-surface hover:noise-texture hover:border-secondary-foreground/7 hover:text-secondary-foreground hover:brightness-90 hover:shadow-sm"

const sidebarMenuButtonStyles = cva(
  [
    "peer/menu-button relative inline-flex shrink-0 cursor-pointer items-center justify-start gap-1.5 overflow-hidden whitespace-nowrap rounded-md text-left text-sm font-medium select-none",
    "outline-none transition-colors motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset",
    "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
    "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    "group-has-data-[sidebar=menu-action]/menu-item:pr-8",
    "[[data-slot=sidebar-menu-item]:has(>[data-slot=sidebar-menu-badge])>&:not([data-size=icon])]:pr-8",
    "[[data-slot=sidebar-menu-item]:has(>[data-slot=sidebar-menu-badge]):has(>[data-slot=sidebar-menu-action])>&:not([data-size=icon])]:pr-16",
    "group-data-[collapsible=icon]:px-2.5!",
    "[&>span:last-child]:flex-1 [&>span:last-child]:truncate",
  ],
  {
    variants: {
      variant: {
        default: "",
        primary: [filledMenuButtonClasses, "bg-primary border-primary-foreground/7 text-primary-foreground"],
        secondary: [filledMenuButtonClasses, "bg-secondary border-secondary-foreground/7 text-secondary-foreground"],
        accent: [filledMenuButtonClasses, "bg-accent border-accent-foreground/7 text-accent-foreground"],
        success: [filledMenuButtonClasses, "bg-success border-success-foreground/7 text-success-foreground"],
        info: [filledMenuButtonClasses, "bg-info border-info-foreground/7 text-info-foreground"],
        warning: [filledMenuButtonClasses, "bg-warning border-warning-foreground/7 text-warning-foreground"],
        destructive: [filledMenuButtonClasses, "bg-destructive border-destructive-foreground/7 text-destructive-foreground"],
        outline: ["border border-border bg-transparent text-foreground", hoverSurfaceClasses],
        input: "text-foreground border border-input-border bg-input noise-texture solid-surface shadow-xs font-normal",
        ghost: ["border border-transparent bg-transparent text-foreground", hoverSurfaceClasses],
        link: "text-foreground border hover:text-foreground bg-transparent border-transparent",
      },
      size: {
        "2xs": "h-control-height-2xs rounded-[4px] gap-1 px-1.5 text-xs [&_svg:not([class*='size-'])]:size-2.5",
        xs: "h-control-height-xs rounded-[6px] px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-control-height-sm px-3 text-xs [&_svg:not([class*='size-'])]:size-3",
        default: "h-control-height px-4 py-2",
        lg: "h-control-height-lg px-4",
        xl: "h-control-height-xl px-5",
        "2xl": "h-control-height-2xl px-6",
        "icon-2xs": "h-control-height-2xs [&_svg:not([class*='size-'])]:size-2.5",
        "icon-xs": "h-control-height-xs [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "h-control-height-sm [&_svg:not([class*='size-'])]:size-3.5",
        icon: "h-control-height",
        "icon-lg": "h-control-height-lg rounded-full [&_svg:not([class*='size-'])]:size-4.5",
        "icon-xl": "h-control-height-xl rounded-full [&_svg:not([class*='size-'])]:size-5",
        "icon-2xl": "h-control-height-2xl rounded-full [&_svg:not([class*='size-'])]:size-5.5",
      },
      isActive: {
        true: "",
        false: "",
      },
    },
    compoundVariants: [
      {
        variant: "default",
        isActive: false,
        class: "font-normal text-foreground-muted hover:bg-sidebar-accent/8 hover:text-sidebar-foreground",
      },
      {
        variant: "default",
        isActive: true,
        class: "bg-sidebar-accent/12 text-sidebar-foreground hover:bg-sidebar-accent/16",
      },
    ],
  },
)

export type SidebarMenuButtonVariants = VariantProps<typeof sidebarMenuButtonStyles>

export function sidebarMenuButtonVariants({
  variant = "default",
  size = "default",
  isActive = false,
}: SidebarMenuButtonVariants = {}) {
  const isIcon = size?.startsWith("icon")

  return cn(
    sidebarMenuButtonStyles({ variant, size, isActive }),
    !isIcon && "w-full",
    isIcon && [
      "mx-auto w-auto aspect-square justify-center px-0",
      "group-has-data-[sidebar=menu-action]/menu-item:pr-0",
      "group-data-[collapsible=icon]:w-auto! group-data-[collapsible=icon]:px-0!",
    ],
    isIcon && variant === "default" && !isActive && "text-sidebar-foreground/50 hover:text-sidebar-foreground/80",
  )
}
