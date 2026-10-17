<script setup lang="ts">
import { ref } from 'vue'
import { ExternalLink, FileCode, FileImage, Film, FolderPlus, Music, SunMoon, Trash } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from 'workspace-packages/ui/command'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const open = ref(false)

const files = [
  { label: 'Hot Topic (bbno$) - 00001.mp4', icon: Film, hint: 'assets / video' },
  { label: 'DJ Karna Su Sayang [Semporna Remix].mp3', icon: Music, hint: 'assets / audio' },
  { label: 'HK0DSVBXQAAjeLC.jpeg', icon: FileImage, hint: 'assets / images' },
  { label: 'app.css', icon: FileCode, hint: 'root' },
]
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Command Palette</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A searchable command menu in a modal — filter, ↑↓ selection, click or Enter to run.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- Open command palette… -->
        <Button variant="secondary" @click="open = true">
          Open command palette…
        </Button>

        <!-- Command Palette -->
        <CommandDialog v-model:open="open" title="Command Palette" description="Search for a command to run…">
          <CommandInput placeholder="Search files and commands…" />
          <CommandList>
            <CommandEmpty>
              <span>No results found.</span>
              <span class="text-xs text-foreground-subtle">Try a shorter query</span>
            </CommandEmpty>

            <!-- Files -->
            <CommandGroup heading="Files">
              <CommandItem v-for="f in files" :key="f.label" :value="f.label" @select="open = false">
                <component :is="f.icon" class="text-foreground-muted" />
                <span class="min-w-0 flex-1 truncate">{{ f.label }}</span>
                <span class="text-xs text-foreground-subtle">{{ f.hint }}</span>
              </CommandItem>
            </CommandGroup>

            <!-- Commands -->
            <CommandGroup heading="Commands">
              <CommandItem value="New Folder" @select="open = false">
                <FolderPlus class="text-foreground-muted" />
                <span class="flex-1">New Folder</span>
                <CommandShortcut>⌘⇧N</CommandShortcut>
              </CommandItem>
              <CommandItem value="Toggle theme" @select="open = false">
                <SunMoon class="text-foreground-muted" />
                <span class="flex-1">Toggle theme</span>
                <CommandShortcut>⌘T</CommandShortcut>
              </CommandItem>
              <CommandItem value="Open Resource Manager" @select="open = false">
                <ExternalLink class="text-foreground-muted" />
                <span class="flex-1">Open Resource Manager</span>
                <CommandShortcut>⌘R</CommandShortcut>
              </CommandItem>
              <CommandItem value="Empty Trash" @select="open = false">
                <Trash class="text-destructive" />
                <span class="flex-1 text-destructive">Empty Trash…</span>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </CommandDialog>
      </ComponentItemSectionExample>
    </ComponentItemSection>
  </ComponentContent>
</template>
