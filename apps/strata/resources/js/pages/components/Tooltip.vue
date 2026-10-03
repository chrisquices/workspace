<script setup lang="ts">
import { Plus } from '@lucide/vue'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@components/tooltip'
import { Button } from '@components/button'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Tooltip</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A small label that appears on hover or focus — for hints, shortcuts, and icon-button clarification.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Tooltip>
          <TooltipTrigger as-child>
            <Button variant="secondary">Hover me</Button>
          </TooltipTrigger>
          <TooltipContent>
            Add to library
          </TooltipContent>
        </Tooltip>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Sides -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Sides</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex items-center gap-4">
          <Tooltip v-for="side in (['top', 'right', 'bottom', 'left'] as const)" :key="side">
            <TooltipTrigger as-child>
              <Button variant="secondary" size="icon" :aria-label="side"><Plus /></Button>
            </TooltipTrigger>
            <TooltipContent :side="side" class="capitalize">{{ side }}</TooltipContent>
          </Tooltip>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
