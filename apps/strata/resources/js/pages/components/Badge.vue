<script setup lang="ts">
import { Badge } from '@components/badge'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'

const variants = ['primary', 'secondary', 'success', 'warning', 'info', 'destructive'] as const
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Badge</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A small pill for status, counts, and labels.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Variants -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Variants</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-wrap items-center gap-2">
          <Badge v-for="v in variants" :key="v" :variant="v">{{ v.charAt(0).toUpperCase() + v.slice(1) }}</Badge>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
