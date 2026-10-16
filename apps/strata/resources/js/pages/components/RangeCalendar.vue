<script setup lang="ts">
import { shallowRef } from 'vue'
import { getLocalTimeZone, today } from '@internationalized/date'
import type { DateRange } from 'reka-ui'
import { RangeCalendar } from 'workspace-packages/ui/range-calendar'

import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'

const start = today(getLocalTimeZone())

const range = shallowRef<DateRange>({ start, end: start.add({ days: 6 }) })
const twoMonthRange = shallowRef<DateRange>({ start, end: start.add({ days: 13 }) })
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Range Calendar</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A calendar for selecting a start and end date — click once to anchor, again to complete the range.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-72">
          <RangeCalendar v-model="range" class="rounded-lg border border-border-faint bg-background" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Two months -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Two months</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-144">
          <RangeCalendar v-model="twoMonthRange" :number-of-months="2" class="min-w-max rounded-lg border border-border-faint bg-background" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Min / max range -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Min / max range</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-72">
          <RangeCalendar
              :default-placeholder="start"
              :min-value="start"
              :max-value="start.add({ days: 30 })"
              class="rounded-lg border border-border-faint bg-background"
          />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-72">
          <RangeCalendar
              :model-value="range"
              disabled
              class="rounded-lg border border-border-faint bg-background"
          />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
