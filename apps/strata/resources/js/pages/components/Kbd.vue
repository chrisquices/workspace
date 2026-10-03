<script setup lang="ts">
import { Kbd, KbdGroup } from '@components/kbd'
import { Button } from '@components/button'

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
    <ComponentHeaderTitle>Kbd</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A keyboard-key badge for displaying shortcuts and key combinations.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Single key -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Single key</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex items-center gap-4">
          <Kbd>⌘</Kbd>
          <Kbd>Esc</Kbd>
          <Kbd>⏎</Kbd>
          <Kbd>Tab</Kbd>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Combination -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Combination</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <KbdGroup>
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </KbdGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- In text -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>In text</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <p class="text-sm text-foreground-muted">
          Press <KbdGroup><Kbd>⌘</Kbd><Kbd>K</Kbd></KbdGroup> to open the command palette,
          or <Kbd>/</Kbd> to search.
        </p>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- In a button -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>In a button</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <Button variant="secondary">
          Search
          <KbdGroup>
            <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </KbdGroup>
        </Button>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
