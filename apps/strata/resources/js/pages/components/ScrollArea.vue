<script setup lang="ts">
import {ScrollArea, ScrollBar} from 'workspace-packages/ui/scroll-area'

import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'
import {Card, CardContent} from "workspace-packages/ui/card";

const tags = Array.from({length: 40}, (_, i) => `v1.2.0-beta.${40 - i}`)
const artworks = Array.from({length: 12}, (_, i) => `Study #${i + 1}`)
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Scroll Area</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A viewport with styled, cross-browser scrollbars — for overflowing lists and panels.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Vertical -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Vertical</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card class="p-0!">
          <CardContent class="p-0!">
            <ScrollArea class="h-72">
              <div class="p-4">
                <h4 class="mb-2 text-sm font-medium text-foreground">Tags</h4>
                <div
                    v-for="tag in tags"
                    :key="tag"
                    class="border-b border-border-faint py-2 text-sm text-foreground-muted last:border-0"
                >
                  {{ tag }}
                </div>
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Horizontal -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Horizontal</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Card class="p-0!">
          <CardContent class="p-0!">
            <ScrollArea class="whitespace-nowrap">
              <div class="flex gap-4 p-4">
                <figure v-for="art in artworks" :key="art" class="shrink-0">
                  <div
                      class="flex size-40 items-center justify-center rounded-lg bg-secondary text-sm text-foreground-muted">
                    {{ art }}
                  </div>
                  <figcaption class="pt-2 text-xs text-foreground-subtle">{{ art }}</figcaption>
                </figure>
              </div>
              <ScrollBar orientation="horizontal"/>
            </ScrollArea>
          </CardContent>
        </Card>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
