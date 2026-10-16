<script setup lang="ts">
import { Bold, Italic, Underline } from '@lucide/vue'
import { Toggle } from 'workspace-packages/ui/toggle'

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
    <ComponentHeaderTitle>Toggle</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A two-state button that can be pressed on or off — for formatting controls and settings.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex items-center gap-2">
          <Toggle aria-label="Bold"><Bold /></Toggle>
          <Toggle :default-value="true" aria-label="Italic"><Italic /></Toggle>
          <Toggle aria-label="Underline">
            <Underline />
            Underline
          </Toggle>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Outline -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Outline</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex items-center gap-2">
          <Toggle variant="outline" aria-label="Bold"><Bold /></Toggle>
          <Toggle variant="outline" :default-value="true" aria-label="Italic"><Italic /></Toggle>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Sizes -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Sizes</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex items-center gap-2">
          <Toggle size="sm" aria-label="Bold small"><Bold /></Toggle>
          <Toggle size="default" aria-label="Bold default"><Bold /></Toggle>
          <Toggle size="lg" aria-label="Bold large"><Bold /></Toggle>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Toggle disabled aria-label="Bold disabled"><Bold /></Toggle>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
