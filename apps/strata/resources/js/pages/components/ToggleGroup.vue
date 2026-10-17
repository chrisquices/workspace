<script setup lang="ts">
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Underline } from '@lucide/vue'
import { ToggleGroup, ToggleGroupItem } from 'workspace-packages/ui/toggle-group'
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
    <ComponentHeaderTitle>Toggle Group</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A set of toggle buttons grouped as one control — single or multiple selection.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Multiple (joined) -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Multiple (joined)</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <ToggleGroup type="multiple" :default-value="['bold']">
          <ToggleGroupItem value="bold">
            <Bold />
          </ToggleGroupItem>
          <ToggleGroupItem value="italic">
            <Italic />
          </ToggleGroupItem>
          <ToggleGroupItem value="underline">
            <Underline />
          </ToggleGroupItem>
        </ToggleGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Single &middot; outline -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Single &middot; outline</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <ToggleGroup type="single" variant="outline" default-value="center">
          <ToggleGroupItem value="left">
            <AlignLeft />
          </ToggleGroupItem>
          <ToggleGroupItem value="center">
            <AlignCenter />
          </ToggleGroupItem>
          <ToggleGroupItem value="right">
            <AlignRight />
          </ToggleGroupItem>
        </ToggleGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Spaced -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Spaced</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <ToggleGroup type="single" variant="outline" :spacing="2" default-value="bold">
          <ToggleGroupItem value="bold">
            <Bold />
          </ToggleGroupItem>
          <ToggleGroupItem value="italic">
            <Italic />
          </ToggleGroupItem>
          <ToggleGroupItem value="underline">
            <Underline />
          </ToggleGroupItem>
        </ToggleGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
