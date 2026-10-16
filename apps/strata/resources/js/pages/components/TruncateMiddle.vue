<script setup lang="ts">
import { TruncateMiddle } from 'workspace-packages/ui/truncate-middle'

import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const fileName = 'quarterly-performance-review-final-approved-version-2026.pdf'
const assetUrl = 'https://assets.example.com/uploads/2026/brand/storyboards/launch-campaign-master-export.mov'
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Truncate Middle</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Preserve the end of long names, paths, and identifiers while the middle collapses.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-72 rounded-md border bg-surface-muted p-3 text-sm">
          <TruncateMiddle>{{ fileName }}</TruncateMiddle>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- End Length -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>End Length</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="grid w-full max-w-md gap-3 text-sm">
          <TruncateMiddle class="w-72" :end-length="4">{{ fileName }}</TruncateMiddle>
          <TruncateMiddle class="w-72" :end-length="12">{{ fileName }}</TruncateMiddle>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Optimized -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Optimized</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-80 rounded-md border bg-surface-muted p-3 text-sm">
          <TruncateMiddle optimize>{{ assetUrl }}</TruncateMiddle>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
