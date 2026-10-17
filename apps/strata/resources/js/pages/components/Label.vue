<script setup lang="ts">
import { Label } from 'workspace-packages/ui/label'
import { Input } from 'workspace-packages/ui/input'
import { Checkbox } from 'workspace-packages/ui/checkbox'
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
    <ComponentHeaderTitle>Label</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      An accessible caption for a form control — associates text with an input, checkbox, or field.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex w-full max-w-sm flex-col gap-4">
          <Label for="email">Email address</Label>
          <Input
            id="email"
            type="email"
            placeholder="you@example.com" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With checkbox -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With checkbox</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Label for="terms">
          <Checkbox id="terms" />
          Accept terms and conditions
        </Label>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="group flex w-full max-w-sm flex-col gap-4" data-disabled="true">
          <Label for="name">Full name</Label>
          <Input
            id="name"
            placeholder="Disabled"
            disabled />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
