<script setup lang="ts">
import { ref } from 'vue'
import { getLocalTimeZone, today } from '@internationalized/date'
import { DatePicker } from 'workspace-packages/ui/date-picker'
import { Field, FieldDescription, FieldTitle } from 'workspace-packages/ui/field'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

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
        <DatePicker
          v-model="date" />
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With field -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With field</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- Date of birth -->
        <Field orientation="vertical" class="max-w-xs">
          <FieldTitle>Date of birth</FieldTitle>
          <DatePicker
            v-model="fieldDate"
            class="w-full" />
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
          :max-value="today(getLocalTimeZone()).add({ days: 30 })" />
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <DatePicker
          disabled />
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
