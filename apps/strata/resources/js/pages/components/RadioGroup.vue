<script setup lang="ts">
import { ref } from 'vue'
import { RadioGroup, RadioGroupItem } from '@components/radio-group'
import { Label } from '@components/label'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'

const density = ref('comfortable')
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Radio Group</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A set of mutually exclusive options — exactly one selection at a time.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <RadioGroup v-model="density">
          <div class="flex items-center gap-4">
            <RadioGroupItem id="d1" value="default" />
            <Label for="d1">Default</Label>
          </div>
          <div class="flex items-center gap-4">
            <RadioGroupItem id="d2" value="comfortable" />
            <Label for="d2">Comfortable</Label>
          </div>
          <div class="flex items-center gap-4">
            <RadioGroupItem id="d3" value="compact" />
            <Label for="d3">Compact</Label>
          </div>
        </RadioGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <RadioGroup default-value="on" disabled>
          <div class="flex items-center gap-4">
            <RadioGroupItem id="s1" value="on" />
            <Label for="s1">Enabled option</Label>
          </div>
          <div class="flex items-center gap-4">
            <RadioGroupItem id="s2" value="off" />
            <Label for="s2">Another option</Label>
          </div>
        </RadioGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
