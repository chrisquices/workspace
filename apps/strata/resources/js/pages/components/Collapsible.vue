<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@components/collapsible'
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
    <ComponentHeaderTitle>Collapsible</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A single section that expands and collapses. Behavior and a11y come from reka-ui.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Collapsible class="w-80">
          <CollapsibleTrigger as-child>
            <Button variant="secondary" class="group w-full justify-between">
              <span class="min-w-0 flex-1 truncate text-left">Toggle details</span>
              <ChevronDown class="size-4 shrink-0 text-foreground-muted transition-transform group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent class="px-2 py-4 text-sm text-foreground-muted">
            Collapsibles hold a single open/close section — unlike an accordion, there's no group behavior. The content animates its height smoothly on toggle.
          </CollapsibleContent>
        </Collapsible>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Open by default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Open by default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Collapsible default-open class="w-80">
          <CollapsibleTrigger as-child>
            <Button variant="secondary" class="group w-full justify-between">
              <span class="min-w-0 flex-1 truncate text-left">Recent activity</span>
              <ChevronDown class="size-4 shrink-0 text-foreground-muted transition-transform group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent class="px-2 py-4 text-sm text-foreground-muted">
            <ul class="flex flex-col gap-4">
              <li>Renamed “draft.md” → “notes.md”</li>
              <li>Shared the Assets folder with your team</li>
              <li>Archived 3 old sessions</li>
            </ul>
          </CollapsibleContent>
        </Collapsible>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
