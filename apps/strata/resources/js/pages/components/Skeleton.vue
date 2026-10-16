<script setup lang="ts">
import { Skeleton } from 'workspace-packages/ui/skeleton'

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
    <ComponentHeaderTitle>Skeleton</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A placeholder shimmer shown while content loads — preserves layout and reduces perceived latency.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Shapes -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Shapes</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-col gap-4">
          <Skeleton class="h-9 w-64 rounded-full" />
          <Skeleton class="h-4 w-56" />
          <Skeleton class="h-4 w-40" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Card placeholder -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Card placeholder</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex items-center gap-4">
          <Skeleton class="size-12 rounded-full" />
          <div class="flex flex-col gap-4">
            <Skeleton class="h-4 w-40" />
            <Skeleton class="h-4 w-32" />
          </div>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Media card -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Media card</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-col gap-4">
          <Skeleton class="h-40 w-64" />
          <Skeleton class="h-4 w-64" />
          <Skeleton class="h-4 w-48" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
