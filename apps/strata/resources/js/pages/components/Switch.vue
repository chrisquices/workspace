<script setup lang="ts">
import { ref } from 'vue'
import { Switch } from '@components/switch'
import { Label } from '@components/label'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'

const airplane = ref(true)
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Switch</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A toggle for a single on/off setting — an immediate, binary alternative to a checkbox.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex items-center gap-4">
          <Switch id="airplane" v-model="airplane" />
          <Label for="airplane">Airplane mode</Label>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- States -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>States</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-col gap-4">
          <div class="flex items-center gap-4">
            <Switch :default-value="false" />
            <Label>Off</Label>
          </div>
          <div class="flex items-center gap-4">
            <Switch :default-value="true" />
            <Label>On</Label>
          </div>
          <div class="flex items-center gap-4">
            <Switch :default-value="false" disabled />
            <Label>Disabled off</Label>
          </div>
          <div class="flex items-center gap-4">
            <Switch :default-value="true" disabled />
            <Label>Disabled on</Label>
          </div>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
