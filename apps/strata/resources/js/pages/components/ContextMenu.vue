<script setup lang="ts">
import { Copy, CopyPlus, FolderOpen, FolderPlus, Info, PenLine, Share2, Trash2 } from '@lucide/vue'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuShortcut, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger, ContextMenuTrigger } from 'workspace-packages/ui/context-menu'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Context Menu</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Right-click to open — icons, shortcuts, a submenu, and a destructive item.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- Right-click here -->
        <ContextMenu>
          <ContextMenuTrigger
            class="flex h-32 w-72 items-center justify-center rounded-lg border border-dashed border-border text-sm text-foreground-muted">
            Right-click here
          </ContextMenuTrigger>

          <ContextMenuContent class="w-56">

            <!-- Label -->
            <ContextMenuLabel>
              Actions
            </ContextMenuLabel>

            <ContextMenuItem>
              <FolderPlus />
              <span class="flex-1">New Folder</span>
              <ContextMenuShortcut>⌘⇧N</ContextMenuShortcut>
            </ContextMenuItem>

            <ContextMenuItem>
              <FolderOpen />
              <span class="flex-1">Open</span>
              <ContextMenuShortcut>↩</ContextMenuShortcut>
            </ContextMenuItem>

            <ContextMenuItem>
              <Info />
              <span class="flex-1">Get Info</span>
              <ContextMenuShortcut>⌘I</ContextMenuShortcut>
            </ContextMenuItem>

            <!-- Separator -->
            <ContextMenuSeparator />

            <ContextMenuItem>
              <Copy />
              <span class="flex-1">Copy</span>
              <ContextMenuShortcut>⌘C</ContextMenuShortcut>
            </ContextMenuItem>

            <ContextMenuItem>
              <CopyPlus />
              <span class="flex-1">Duplicate</span>
              <ContextMenuShortcut>⌘D</ContextMenuShortcut>
            </ContextMenuItem>

            <ContextMenuItem>
              <PenLine />
              <span class="flex-1">Rename…</span>
            </ContextMenuItem>

            <!-- Separator -->
            <ContextMenuSeparator />

            <ContextMenuSub>
              <ContextMenuSubTrigger>
                <Share2 />
                <span class="flex-1">Share</span>
              </ContextMenuSubTrigger>
              <ContextMenuSubContent>

                <!-- Message -->
                <ContextMenuItem>Message</ContextMenuItem>

                <!-- Email -->
                <ContextMenuItem>Email</ContextMenuItem>

                <!-- AirDrop -->
                <ContextMenuItem>AirDrop</ContextMenuItem>
              </ContextMenuSubContent>
            </ContextMenuSub>

            <!-- Separator -->
            <ContextMenuSeparator />

            <ContextMenuItem variant="destructive">
              <Trash2 />
              <span class="flex-1">Move to Trash</span>
              <ContextMenuShortcut>⌘⌫</ContextMenuShortcut>
            </ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
      </ComponentItemSectionExample>
    </ComponentItemSection>
  </ComponentContent>
</template>
