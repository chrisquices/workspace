<script setup lang="ts">
import { Link, usePage } from "@inertiajs/vue3"
import type { Component } from "vue"
import {
  AppWindow,
  BadgeAlert,
  BadgeCheck,
  BetweenHorizontalStart,
  BotMessageSquare,
  Braces,
  ChevronDownSquare,
  ChevronsUpDown,
  CircleDashed,
  CircleDot,
  CircleEllipsis,
  Columns2,
  Command,
  Expand,
  Eye,
  FileCode2,
  FileText,
  GalleryVerticalEnd,
  Grip,
  Heading,
  Image as ImageIcon,
  Inbox,
  InspectionPanel,
  Keyboard,
  Layers2,
  LayoutGrid,
  ListChecks,
  ListFilter,
  ListOrdered,
  Loader,
  LoaderCircle,
  Menu,
  MessageCircleMore,
  MousePointer2,
  Music,
  PanelBottom,
  PanelTop,
  Paperclip,
  PencilLine,
  PictureInPicture2,
  Pipette,
  RectangleHorizontal,
  RectangleVertical,
  Rows3,
  Scroll,
  ScrollText,
  SeparatorHorizontal,
  SlidersHorizontal,
  SquareCheck,
  SquareMenu,
  SquareMousePointer,
  Table2,
  Tags,
  TextCursorInput,
  ToggleLeft,
  Type,
  Waypoints,
  WrapText,
} from "@lucide/vue"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@components/sidebar"

const componentPages = import.meta.glob("../pages/components/*.vue")
const components = Object.keys(componentPages)
  .map((path) => {
    const id = path.split("/").pop()?.replace(/\.vue$/, "") ?? ""
    const name = id
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")

    return { id, name }
  })
  .filter((component) => component.id)
  .sort((a, b) => a.name.localeCompare(b.name))

const page = usePage()
const isActive = (href: string) => page.url === href

const componentIcons: Record<string, Component> = {
  Accordion: ChevronDownSquare,
  Alert: BadgeAlert,
  AlertDialog: InspectionPanel,
  AspectRatio: Expand,
  Attachment: Paperclip,
  Avatar: CircleEllipsis,
  Badge: BadgeCheck,
  Breadcrumbs: Waypoints,
  Bubble: BotMessageSquare,
  Button: RectangleHorizontal,
  ButtonGroup: BetweenHorizontalStart,
  Card: RectangleVertical,
  Checkbox: SquareCheck,
  CodeBlock: Braces,
  Collapsible: ChevronsUpDown,
  Combobox: ListFilter,
  CommandPalette: Command,
  ContextMenu: SquareMenu,
  Dialog: AppWindow,
  Drawer: PanelBottom,
  DropdownMenu: Menu,
  Empty: Inbox,
  HoverCard: Eye,
  Input: TextCursorInput,
  InputGroup: Rows3,
  InputOTP: Grip,
  Kbd: Keyboard,
  Label: Heading,
  Marker: PencilLine,
  Menubar: PanelTop,
  Message: MessageCircleMore,
  MessageScroller: ScrollText,
  NativeSelect: ListOrdered,
  NavigationMenu: PanelTop,
  NumberField: Type,
  Pagination: GalleryVerticalEnd,
  Popover: PictureInPicture2,
  Progress: Loader,
  RadioGroup: CircleDot,
  Resizable: Columns2,
  ScrollArea: Scroll,
  Select: ListChecks,
  Separator: SeparatorHorizontal,
  Sheet: Layers2,
  Skeleton: CircleDashed,
  Slider: SlidersHorizontal,
  Spinner: LoaderCircle,
  Switch: ToggleLeft,
  Table: Table2,
  Tabs: LayoutGrid,
  TagsInput: Tags,
  Textarea: WrapText,
  Toggle: MousePointer2,
  ToggleGroup: SquareMousePointer,
  Tooltip: Pipette,
}
</script>

<template>
  <Sidebar
    position="sticky"
    class="top-0 h-full"
  >
    <SidebarContent class="px-space py-space">
      <SidebarGroup>
        <SidebarGroupLabel class="font-mono uppercase tracking-[0.14em]">Engines</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/canvas')">
                  <Link href="/engines/canvas">
                    <PencilLine />
                    <span>Canvas</span>
                  </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/draggable')">
                  <Link href="/engines/draggable">
                    <MousePointer2 />
                    <span>Draggable</span>
                  </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/droppable')">
                  <Link href="/engines/droppable">
                    <SquareMousePointer />
                    <span>Droppable</span>
                  </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/dropzone')">
                  <Link href="/engines/dropzone">
                    <Inbox />
                    <span>Dropzone</span>
                  </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/image-viewer')">
                  <Link href="/engines/image-viewer">
                    <ImageIcon />
                    <span>Image Viewer</span>
                  </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/music-player')">
                  <Link href="/engines/music-player">
                    <Music />
                    <span>Music Player</span>
                  </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/pdf')">
                  <Link href="/engines/pdf">
                    <FileText />
                    <span>PDF Viewer</span>
                  </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/selection')">
                  <Link href="/engines/selection">
                    <SquareCheck />
                    <span>Selection</span>
                  </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/video-player')">
                  <Link href="/engines/video-player">
                    <PanelTop />
                    <span>Video Player</span>
                  </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/virtualize')">
                  <Link href="/engines/virtualize">
                    <Rows3 />
                    <span>Virtualize</span>
                  </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      <SidebarGroup>
        <SidebarGroupLabel class="font-mono uppercase tracking-[0.14em]">Components</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            <SidebarMenuItem v-for="c in components" :key="c.id">
              <SidebarMenuButton as-child :is-active="isActive(`/components/${c.id}`)">
                  <Link :href="`/components/${c.id}`">
                    <component :is="componentIcons[c.id] ?? FileCode2" />
                    <span>{{ c.name }}</span>
                  </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>
  </Sidebar>
</template>
