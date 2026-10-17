<script setup lang="ts">
import { FileCode, FileText, Folder, Image, Music, Video } from '@lucide/vue'
import { Tree } from 'workspace-packages/ui/tree'
import { Card } from "workspace-packages/ui/card"
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const files = [
  {
    id: 'new-tab',
    label: 'new-tab',
    icon: Folder,
    children: [
      {
        id: 'assets',
        label: 'assets',
        icon: Folder,
        children: [
          {
            id: 'audio',
            label: 'audio',
            icon: Folder,
            children: [
              { id: 'audio/can-can-world', label: 'Can Can World.mp3', icon: Music },
              { id: 'audio/eyes-on-you', label: 'Eyes on You.mp3', icon: Music },
              { id: 'audio/time-files', label: 'Time Files!.mp3', icon: Music },
            ],
          },
          {
            id: 'video',
            label: 'video',
            icon: Folder,
            children: [
              { id: 'video/time-files', label: 'Time Files! (Kamel).mp4', icon: Video },
              { id: 'video/veggie-dance', label: "Veggie Dance (Gracie's Corner).mp4", icon: Video },
            ],
          },
          {
            id: 'images',
            label: 'images',
            icon: Folder,
            children: [
              { id: 'images/screenshot', label: 'Screenshot 2026-06-09.png', icon: Image },
              { id: 'images/sheet-0', label: 'sheet-0.webp', icon: Image },
            ],
          },
        ],
      },
      {
        id: 'ui',
        label: 'ui',
        icon: Folder,
        children: [
          { id: 'ui/grid', label: 'Grid.dc.html', icon: FileCode },
          { id: 'ui/musicbar', label: 'MusicBar.dc.html', icon: FileCode },
          { id: 'ui/theme', label: 'theme.js', icon: FileCode },
        ],
      },
      { id: 'app.css', label: 'app.css', icon: FileCode },
      { id: 'claude.md', label: 'CLAUDE.md', icon: FileText },
    ],
  },
]

const withCounts = [
  {
    id: 'inbox',
    label: 'Inbox',
    icon: Folder,
    count: 12,
    children: [
      { id: 'inbox/starred', label: 'Starred', icon: FileText, count: 3 },
      { id: 'inbox/archive', label: 'Archive', icon: FileText, count: 128 },
    ],
  },
  {
    id: 'projects',
    label: 'Projects',
    icon: Folder,
    count: 4,
    children: [
      { id: 'projects/tabby', label: 'tabby', icon: Folder, count: 2 },
    ],
  },
]
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Tree</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A collapsible file/folder tree built on reka-ui — arbitrary nesting, keyboard navigation, animated expand/collapse.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card class="w-64">
          <Tree :data="files" :default-expanded-ids="['new-tab', 'assets']">
          </Tree>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With counts -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With counts</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card class="w-64">
          <Tree :data="withCounts" :default-expanded-ids="['inbox', 'projects']">
          </Tree>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
