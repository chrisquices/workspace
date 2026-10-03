<script setup lang="ts">
import { ref } from 'vue'
import { getLocalTimeZone, today } from '@internationalized/date'
import { DatePicker } from '@components/date-picker'
import { Field, FieldDescription, FieldLabel } from '@components/field'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'

const date = ref()
const fieldDate = ref()
const rangeDate = ref()
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Date Picker</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A button that opens a calendar in a popover — composed from Popover, Button, and Calendar.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <DatePicker v-model="date" />
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With field -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With field</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Field class="max-w-xs">
          <FieldLabel>Date of birth</FieldLabel>
          <DatePicker v-model="fieldDate" class="w-full" />
          <FieldDescription>Used to verify your age.</FieldDescription>
        </Field>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Date range constraint -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Min / max range</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <DatePicker
            v-model="rangeDate"
            placeholder="Pick a delivery date"
            :min-value="today(getLocalTimeZone())"
            :max-value="today(getLocalTimeZone()).add({ days: 30 })"
        />
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <DatePicker disabled />
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
