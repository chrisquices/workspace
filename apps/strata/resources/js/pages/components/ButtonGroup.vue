<script setup lang="ts">
import { Bold, ChevronDown, Copy, Italic, Minus, Plus, Underline } from '@lucide/vue'
import { Button } from 'workspace-packages/ui/button'
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from 'workspace-packages/ui/button-group'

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
    <ComponentHeaderTitle>Button Group</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      Groups related buttons into a single connected unit, horizontally or vertically.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Horizontal -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Horizontal</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <ButtonGroup>
          <Button variant="secondary">Left</Button>
          <Button variant="secondary">Center</Button>
          <Button variant="secondary">Right</Button>
        </ButtonGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Icon toolbar -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Icon toolbar</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <ButtonGroup>
          <Button variant="secondary" size="icon" aria-label="Bold"><Bold /></Button>
          <Button variant="secondary" size="icon" aria-label="Italic"><Italic /></Button>
          <Button variant="secondary" size="icon" aria-label="Underline"><Underline /></Button>
        </ButtonGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With separator -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With separator</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <ButtonGroup>
          <Button variant="secondary"><Copy /> Copy</Button>
          <ButtonGroupSeparator />
          <Button variant="secondary" size="icon" aria-label="More"><ChevronDown /></Button>
        </ButtonGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With text label -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With text label</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <ButtonGroup>
          <Button variant="secondary" size="icon" aria-label="Decrease"><Minus /></Button>
          <ButtonGroupText>12</ButtonGroupText>
          <Button variant="secondary" size="icon" aria-label="Increase"><Plus /></Button>
        </ButtonGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Vertical -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Vertical</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <ButtonGroup orientation="vertical" class="w-40">
          <Button variant="secondary">Top</Button>
          <Button variant="secondary">Middle</Button>
          <Button variant="secondary">Bottom</Button>
        </ButtonGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
