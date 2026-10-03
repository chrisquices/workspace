<script setup lang="ts">
import { Search } from '@lucide/vue'
import { Input } from '@components/input'
import { Label } from '@components/label'

import ComponentContent from '@app/catalog/ComponentContent.vue'
import ComponentHeader from '@app/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@app/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@app/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@app/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@app/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@app/catalog/ComponentItemSectionExample.vue'
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Input</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A text field for capturing single-line input — the base control behind forms and search.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Input class="max-w-sm" placeholder="Email address" />
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With label -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With label</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex w-full max-w-sm flex-col gap-4">
          <Label class="text-foreground-muted">Workspace name</Label>
          <Input placeholder="Acme Inc." />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Input class="max-w-sm" placeholder="Disabled" disabled />
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Invalid -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Invalid</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Input class="max-w-sm" placeholder="you@example" aria-invalid="true" default-value="not-an-email" />
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
