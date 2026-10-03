<script setup lang="ts">
import { ref } from 'vue'
import {
  NumberField,
  NumberFieldContent,
  NumberFieldDecrement,
  NumberFieldIncrement,
  NumberFieldInput,
} from '@components/number-field'
import { Label } from '@components/label'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'

const qty = ref(5)
const guests = ref(2)
const disabled = ref(10)
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Number Field</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A numeric input with stepper controls — increment/decrement with clamping, keyboard, and scroll support.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <NumberField v-model="qty" class="w-36">
          <NumberFieldContent>
            <NumberFieldDecrement />
            <NumberFieldInput />
            <NumberFieldIncrement />
          </NumberFieldContent>
        </NumberField>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With label &amp; range -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With label &amp; range</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <NumberField v-model="guests" :min="1" :max="8" class="w-36">
          <Label>Guests</Label>
          <NumberFieldContent>
            <NumberFieldDecrement />
            <NumberFieldInput />
            <NumberFieldIncrement />
          </NumberFieldContent>
        </NumberField>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <NumberField v-model="disabled" disabled class="w-36">
          <NumberFieldContent>
            <NumberFieldDecrement />
            <NumberFieldInput />
            <NumberFieldIncrement />
          </NumberFieldContent>
        </NumberField>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
