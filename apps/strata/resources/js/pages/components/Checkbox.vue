<script setup lang="ts">
import { Checkbox } from 'workspace-packages/ui/checkbox'
import { Label } from 'workspace-packages/ui/label'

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
    <ComponentHeaderTitle>Checkbox</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A box that's checked, unchecked, or indeterminate.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- States -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>States</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-col gap-4">
          <Label class="cursor-pointer">
            <Checkbox :default-value="true" />
            <span class="text-sm text-foreground">Accept terms and conditions</span>
          </Label>
          <Label class="cursor-pointer">
            <Checkbox />
            <span class="text-sm text-foreground">Subscribe to the newsletter</span>
          </Label>
          <Label class="cursor-pointer">
            <Checkbox model-value="indeterminate" />
            <span class="text-sm text-foreground">Select all (3 of 8)</span>
          </Label>
          <Label class="cursor-not-allowed">
            <Checkbox :default-value="true" disabled />
            <span class="text-sm text-foreground">Managed by admin</span>
          </Label>
          <Label class="cursor-not-allowed">
            <Checkbox disabled />
            <span class="text-sm text-foreground">Unavailable option</span>
          </Label>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>
  </ComponentContent>
</template>
