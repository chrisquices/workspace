<script setup lang="ts">
import { Textarea } from 'workspace-packages/ui/textarea'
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
    <ComponentHeaderTitle>Textarea</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A multi-line text field for longer free-form input — messages, notes, descriptions.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Textarea class="max-w-sm" placeholder="Type your message…" />
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With label -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With label</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex w-full max-w-sm flex-col gap-4">
          <Label class="text-foreground-muted">Bio</Label>
          <Textarea placeholder="Tell us a little about yourself" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Textarea class="max-w-sm" placeholder="Disabled" disabled />
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Invalid -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Invalid</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Textarea class="max-w-sm" placeholder="Say something…" aria-invalid="true" default-value="!" />
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
