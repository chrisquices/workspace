<script setup lang="ts">
import { shallowRef } from 'vue'
import { CalendarDate, getLocalTimeZone, today } from '@internationalized/date'
import type { DateValue } from 'reka-ui'
import { Calendar } from '@components/calendar'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'

const selected = shallowRef<DateValue>(today(getLocalTimeZone()))
const monthYear = shallowRef<DateValue>(new CalendarDate(2026, 7, 11))
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Calendar</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A single-date calendar with keyboard navigation, month controls, and optional custom month/year selectors.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-72">
          <Calendar v-model="selected" class="rounded-lg border border-border-faint bg-background" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Month and year -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Month and year</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-72">
          <Calendar v-model="monthYear" layout="month-and-year" class="rounded-lg border border-border-faint bg-background" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Two months -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Two months</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="w-144">
            <Calendar :default-placeholder="today(getLocalTimeZone())" :number-of-months="2" class="min-w-max rounded-lg border border-border-faint bg-background" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
