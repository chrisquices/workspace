<script setup lang="ts">
import {RouterLink, useRoute} from "vue-router"
import type { Component } from "vue"
import { AppWindow, BadgeAlert, BadgeCheck, BetweenHorizontalStart, BotMessageSquare, Braces, ChevronDownSquare, ChevronsUpDown, Clipboard, CircleDashed, CircleDot, CircleEllipsis, Columns2, Command, Expand, Eye, FileCode2, FileText, GalleryVerticalEnd, Grip, Heading, Image as ImageIcon, Inbox, InspectionPanel, Keyboard, Layers2, LayoutGrid, ListChecks, ListFilter, ListOrdered, Loader, LoaderCircle, Menu, MessageCircleMore, MousePointer2, Music, PanelBottom, PanelTop, Paperclip, PencilLine, PictureInPicture2, Pipette, RectangleHorizontal, RectangleVertical, Rows3, Scroll, ScrollText, Search, SeparatorHorizontal, SlidersHorizontal, SquareCheck, SquareMenu, SquareMousePointer, Table2, Tags, TextCursorInput, ToggleLeft, Type, Upload, Waypoints, WrapText } from "@lucide/vue"
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "workspace-packages/ui/sidebar"

const componentPages = import.meta.glob("../pages/components/*.vue")
const components = Object.keys(componentPages)
  .map((path) => {
    const id = path.split("/").pop()?.replace(/\.vue$/, "") ?? ""
    const name = id
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")

    const slug = id.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2").toLowerCase()

    return { id: id, name: name, path: `/components/${slug}` }
  })
  .filter((component) => component.id)
  .sort((a, b) => a.name.localeCompare(b.name))

const route = useRoute()
const isActive = (href: string) => route.path === href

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
    class="top-0 h-full">
    <SidebarContent class="px-space py-space">

      <!-- Engines -->
      <SidebarGroup>
        <SidebarGroupLabel class="font-mono uppercase tracking-[0.14em]">
          Engines
        </SidebarGroupLabel>

        <SidebarGroupContent>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/canvas')">
                  <RouterLink to="/engines/canvas">
                    <PencilLine />
                    <span>Canvas</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/clipboard')">
                  <RouterLink to="/engines/clipboard">
                    <Clipboard />
                    <span>Clipboard</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/draggable')">
                  <RouterLink to="/engines/draggable">
                    <MousePointer2 />
                    <span>Draggable</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/droppable')">
                  <RouterLink to="/engines/droppable">
                    <SquareMousePointer />
                    <span>Droppable</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/dropzone')">
                  <RouterLink to="/engines/dropzone">
                    <Inbox />
                    <span>Dropzone</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/image-viewer')">
                  <RouterLink to="/engines/image-viewer">
                    <ImageIcon />
                    <span>Image Viewer</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/music-player')">
                  <RouterLink to="/engines/music-player">
                    <Music />
                    <span>Music Player</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/pdf')">
                  <RouterLink to="/engines/pdf">
                    <FileText />
                    <span>PDF Viewer</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/search')">
                  <RouterLink to="/engines/search">
                    <Search />
                    <span>Search</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/selection')">
                  <RouterLink to="/engines/selection">
                    <SquareCheck />
                    <span>Selection</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/toast')">
                  <RouterLink to="/engines/toast">
                    <MessageCircleMore />
                    <span>Toast</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/upload')">
                  <RouterLink to="/engines/upload">
                    <Upload />
                    <span>Upload</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/video-player')">
                  <RouterLink to="/engines/video-player">
                    <PanelTop />
                    <span>Video Player</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton as-child :is-active="isActive('/engines/virtualize')">
                  <RouterLink to="/engines/virtualize">
                    <Rows3 />
                    <span>Virtualize</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      <!-- Components -->
      <SidebarGroup>
        <SidebarGroupLabel class="font-mono uppercase tracking-[0.14em]">
          Components
        </SidebarGroupLabel>

        <SidebarGroupContent>
          <SidebarMenu>
            <SidebarMenuItem v-for="c in components" :key="c.id">
              <SidebarMenuButton as-child :is-active="isActive(c.path)">
                  <RouterLink :to="c.path">
                    <component :is="componentIcons[c.id] ?? FileCode2" />
                    <span>{{ c.name }}</span>
                  </RouterLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>
  </Sidebar>
</template>
