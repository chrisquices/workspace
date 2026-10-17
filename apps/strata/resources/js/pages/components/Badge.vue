<script setup lang="ts">
import { Badge } from 'workspace-packages/ui/badge'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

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
          <Badge v-for="v in variants" :key="v" :variant="v">
            {{ v.charAt(0).toUpperCase() + v.slice(1) }}
          </Badge>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
