<script setup lang="ts">
import { ref } from 'vue'
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from '@components/native-select'
import { Label } from '@components/label'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'

const fruit = ref('apple')
const tz = ref('pst')
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Native Select</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A styled wrapper around the native <code>&lt;select&gt;</code> — full OS/keyboard behavior, tokenized chrome.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <NativeSelect v-model="fruit">
          <NativeSelectOption value="apple">Apple</NativeSelectOption>
          <NativeSelectOption value="banana">Banana</NativeSelectOption>
          <NativeSelectOption value="blueberry">Blueberry</NativeSelectOption>
          <NativeSelectOption value="grapes">Grapes</NativeSelectOption>
          <NativeSelectOption value="pineapple">Pineapple</NativeSelectOption>
        </NativeSelect>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With label -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With label</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-col gap-4">
          <Label for="tz">Timezone</Label>
          <NativeSelect id="tz" v-model="tz">
            <NativeSelectOptGroup label="North America">
              <NativeSelectOption value="pst">Pacific (PST)</NativeSelectOption>
              <NativeSelectOption value="mst">Mountain (MST)</NativeSelectOption>
              <NativeSelectOption value="est">Eastern (EST)</NativeSelectOption>
            </NativeSelectOptGroup>
            <NativeSelectOptGroup label="Europe">
              <NativeSelectOption value="gmt">London (GMT)</NativeSelectOption>
              <NativeSelectOption value="cet">Berlin (CET)</NativeSelectOption>
            </NativeSelectOptGroup>
          </NativeSelect>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <NativeSelect disabled>
          <NativeSelectOption value="apple">Apple</NativeSelectOption>
        </NativeSelect>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Invalid -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Invalid</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <NativeSelect aria-invalid="true">
          <NativeSelectOption value="">Select a plan…</NativeSelectOption>
          <NativeSelectOption value="pro">Pro</NativeSelectOption>
        </NativeSelect>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
