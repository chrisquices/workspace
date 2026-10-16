<script setup lang="ts">
import { Spinner } from 'workspace-packages/ui/spinner'
import { Button } from 'workspace-packages/ui/button'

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
    <ComponentHeaderTitle>Spinner</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      An animated indicator for indeterminate loading — inherits the current text color and size.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Sizes -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Sizes</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex items-center gap-4 text-foreground">
          <Spinner class="size-3" />
          <Spinner />
          <Spinner class="size-6" />
          <Spinner class="size-8" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Colors -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Colors</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex items-center gap-4">
          <Spinner class="text-foreground" />
          <Spinner class="text-foreground-muted" />
          <Spinner class="text-primary" />
          <Spinner class="text-destructive" />
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- In a button -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>In a button</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex items-center gap-4">
          <Button disabled>
            <Spinner />
            Saving…
          </Button>
          <Button variant="secondary" disabled>
            <Spinner />
            Please wait
          </Button>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
