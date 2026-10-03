<script setup lang="ts">
import { ref } from 'vue'
import { Slider } from '@components/slider'
import { Label } from '@components/label'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'

const volume = ref([50])
const range = ref([25, 75])
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Slider</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      An input for selecting a value or range by dragging along a track.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Single -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Single</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex w-full max-w-sm flex-col gap-4">
          <div class="flex items-center justify-between">
            <Label>Volume</Label>
            <span class="text-sm text-foreground-muted tabular-nums">{{ volume[0] }}</span>
          </div>
          <Slider v-model="volume" :max="100" :step="1" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Range -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Range</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex w-full max-w-sm flex-col gap-4">
          <div class="flex items-center justify-between">
            <Label>Price</Label>
            <span class="text-sm text-foreground-muted tabular-nums">${{ range[0] }} – ${{ range[1] }}</span>
          </div>
          <Slider v-model="range" :max="100" :step="1" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Slider :default-value="[40]" :max="100" disabled class="max-w-sm" />
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
