import type { HTMLAttributes } from "vue"
import type { ButtonVariants } from "workspace-packages/ui/button"
import { buttonVariants } from "workspace-packages/ui/button"
import { cn } from "workspace-packages/ui/utils"

export interface SidebarProps {
  side?: "left" | "right"
  size?: "default" | "sm" | "icon"
  variant?: "sidebar" | "floating" | "inset"
  collapsible?: "offcanvas" | "icon" | "none"
  position?: "fixed" | "sticky"
  class?: HTMLAttributes["class"]
}

export { default as Sidebar } from "./Sidebar.vue"

export { default as SidebarContent } from "./SidebarContent.vue"

export { default as SidebarFooter } from "./SidebarFooter.vue"

export { default as SidebarGroup } from "./SidebarGroup.vue"

export { default as SidebarGroupAction } from "./SidebarGroupAction.vue"

export { default as SidebarGroupContent } from "./SidebarGroupContent.vue"

export { default as SidebarGroupLabel } from "./SidebarGroupLabel.vue"

export { default as SidebarHeader } from "./SidebarHeader.vue"

export { default as SidebarInput } from "./SidebarInput.vue"

export { default as SidebarInset } from "./SidebarInset.vue"

export { default as SidebarMenu } from "./SidebarMenu.vue"

export { default as SidebarMenuAction } from "./SidebarMenuAction.vue"

export { default as SidebarMenuBadge } from "./SidebarMenuBadge.vue"

export { default as SidebarMenuButton } from "./SidebarMenuButton.vue"

export { default as SidebarMenuItem } from "./SidebarMenuItem.vue"

export { default as SidebarMenuSkeleton } from "./SidebarMenuSkeleton.vue"

export { default as SidebarMenuSub } from "./SidebarMenuSub.vue"

export { default as SidebarMenuSubButton } from "./SidebarMenuSubButton.vue"

export { default as SidebarMenuSubItem } from "./SidebarMenuSubItem.vue"

export { default as SidebarProvider } from "./SidebarProvider.vue"

export { default as SidebarRail } from "./SidebarRail.vue"

export { default as SidebarSeparator } from "./SidebarSeparator.vue"

export { default as SidebarTrigger } from "./SidebarTrigger.vue"

export { useSidebar } from "./utils"

const sidebarMenuButtonBase = [
  "peer/menu-button relative mx-2 w-[calc(100%-1rem)] select-none justify-start overflow-hidden text-left",
  "motion-reduce:transition-none focus-visible:ring-inset",
  "aria-disabled:pointer-events-none aria-disabled:opacity-50",
  "group-has-data-[sidebar=menu-action]/menu-item:pr-8",
  "[[data-slot=sidebar-menu-item]:has(>[data-slot=sidebar-menu-badge])>&:not([data-size=icon])]:pr-8",
  "[[data-slot=sidebar-menu-item]:has(>[data-slot=sidebar-menu-badge]):has(>[data-slot=sidebar-menu-action])>&:not([data-size=icon])]:pr-16",
  "group-data-[collapsible=icon]:h-[calc(var(--control-height)-0.25rem)]!",
  "group-data-[collapsible=icon]:w-[calc(100%-0.5rem)]!",
  "group-data-[collapsible=icon]:px-2.5!",
  "[&>span:last-child]:flex-1 [&>span:last-child]:truncate",
]

export type SidebarMenuButtonVariants = Omit<ButtonVariants, "variant"> & {
  variant?: ButtonVariants["variant"] | "default"
  isActive?: boolean
}

export function sidebarMenuButtonVariants({
  variant = "default",
  size = "default",
  isActive = false,
}: SidebarMenuButtonVariants = {}) {
  return cn(
    buttonVariants({ variant: variant === "default" ? (isActive ? "secondary" : "ghost") : variant, size: size }),
    sidebarMenuButtonBase,
    variant === "default" && !isActive && "text-foreground-muted",
    size?.startsWith("icon") && [
      "mx-auto w-auto aspect-square justify-center px-0",
      "group-has-data-[sidebar=menu-action]/menu-item:pr-0",
      "group-data-[collapsible=icon]:w-auto! group-data-[collapsible=icon]:px-0!",
    ],
  )
}
