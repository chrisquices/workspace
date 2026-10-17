<script setup lang="ts">
import { File as FileIcon } from '@lucide/vue'
import { Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay } from 'workspace-packages/ui/grid'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'
import squareImage from '@assets/img-1080x1080.png'
import portraitImage from '@assets/img-1080x1920.png'
import landscapeImage from '@assets/img-1920x1080.png'
import videoPoster from '@assets/Logos.png'

const assets = [
  { id: 1, name: 'brand-symbol-export-final.png', src: squareImage, aspect: 'square' },
  { id: 2, name: 'launch-story-poster-vertical.png', src: portraitImage, aspect: 'portrait' },
  { id: 3, name: 'homepage-hero-wide-composition.png', src: landscapeImage, aspect: 'wide' },
  { id: 4, name: 'campaign-logo-reference.png', src: videoPoster, aspect: 'landscape' },
] as const

const documents = [
  'q3-operating-plan-approved-final.pdf',
  'customer-research-notes-long-version.docx',
  'release-checklist-production.csv',
  'brand-system-token-audit.xlsx',
]
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Grid</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A responsive primitive for displaying media, files, and interactive item collections.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Media -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Media</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Grid class="w-full" item-size="10rem" gap="md">
          <GridItem v-for="asset in assets" :key="asset.id">
            <GridItemContent :aspect="asset.aspect">
              <img
                :src="asset.src"
                :alt="asset.name"
                class="size-full object-cover transition-transform duration-200 ease-out group-hover/grid-item:scale-[1.03] group-focus-within/grid-item:scale-[1.03]"
                draggable="false">
            </GridItemContent>
            <GridItemLabel :name="asset.name" truncate />
          </GridItem>
        </Grid>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Labels Below -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Labels Below</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Grid class="w-full max-w-3xl" item-size="9rem" gap="sm">
          <GridItem v-for="document in documents" :key="document">
            <GridItemContent>
              <div class="flex size-full items-center justify-center text-foreground-muted">
                <FileIcon class="size-8" />
              </div>
            </GridItemContent>
            <GridItemLabel variant="below" :name="document" truncate="middle" />
          </GridItem>
        </Grid>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Interactive -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Interactive</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Grid class="w-full max-w-2xl" item-size="8rem" gap="md">
          <GridItem interactive>
            <GridItemContent>
              <img
                :src="squareImage"
                alt="Selectable asset"
                class="size-full object-cover"
                draggable="false">
            </GridItemContent>
            <GridItemOverlay variant="scrim" visibility="hover" />

            <!-- Selectable asset -->
            <GridItemLabel name="Selectable asset" truncate="end" />
          </GridItem>

          <GridItem interactive loading>
            <GridItemContent>
              <div class="flex size-full items-center justify-center text-foreground-muted">
                <FileIcon class="size-8" />
              </div>
            </GridItemContent>

            <!-- Loading item -->
            <GridItemLabel variant="below" name="Loading item" />
          </GridItem>

          <GridItem interactive disabled>
            <GridItemContent>
              <div class="flex size-full items-center justify-center text-foreground-muted">
                <FileIcon class="size-8" />
              </div>
            </GridItemContent>

            <!-- Disabled item -->
            <GridItemLabel variant="below" name="Disabled item" />
          </GridItem>
        </Grid>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
