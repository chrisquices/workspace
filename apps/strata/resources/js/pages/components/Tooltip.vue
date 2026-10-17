<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { Tooltip, TooltipContent, TooltipTrigger } from 'workspace-packages/ui/tooltip'
import { Button } from 'workspace-packages/ui/button'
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

        <!-- Add to library -->
        <Tooltip>
          <TooltipTrigger as-child>
            <Button variant="secondary">
              Hover me
            </Button>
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
              <Button variant="secondary" size="icon">
                <Plus />
              </Button>
            </TooltipTrigger>

            <TooltipContent :side="side" class="capitalize">{{ side }}</TooltipContent>
          </Tooltip>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
