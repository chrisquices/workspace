<script setup lang="ts">
import { AtSign, CreditCard, Search, Send } from '@lucide/vue'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from 'workspace-packages/ui/input-group'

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
    <ComponentHeaderTitle>Input Group</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      An input paired with inline addons — icons, text affixes, or buttons — sharing one bordered row.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Leading icon -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Leading icon</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <InputGroup class="max-w-sm">
          <InputGroupAddon align="inline-start">
            <Search />
          </InputGroupAddon>
          <InputGroupInput type="search" placeholder="Search components…" />
        </InputGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Text affixes -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Text affixes</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <InputGroup class="max-w-sm">
          <InputGroupAddon align="inline-start">
            <InputGroupText>https://</InputGroupText>
          </InputGroupAddon>
          <InputGroupInput placeholder="acme" />
          <InputGroupAddon align="inline-end">
            <InputGroupText>.com</InputGroupText>
          </InputGroupAddon>
        </InputGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Leading icon + trailing text -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Leading icon + trailing text</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <InputGroup class="max-w-sm">
          <InputGroupAddon align="inline-start">
            <CreditCard />
          </InputGroupAddon>
          <InputGroupInput type="number" placeholder="0.00" />
          <InputGroupAddon align="inline-end">
            <InputGroupText>USD</InputGroupText>
          </InputGroupAddon>
        </InputGroup>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
