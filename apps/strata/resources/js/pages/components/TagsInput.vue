<script setup lang="ts">
import { ref } from 'vue'
import {
  TagsInput,
  TagsInputInput,
  TagsInputItem,
  TagsInputItemDelete,
  TagsInputItemText,
} from 'workspace-packages/ui/tags-input'
import { Label } from 'workspace-packages/ui/label'

import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const frameworks = ref(['Vue', 'React', 'Svelte'])
const empty = ref<string[]>([])
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Tags Input</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A field for entering a list of tokens — type and press Enter to add, backspace or click × to remove.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex w-full max-w-sm flex-col gap-4">
          <Label>Frameworks</Label>
          <TagsInput v-model="frameworks">
            <TagsInputItem v-for="tag in frameworks" :key="tag" :value="tag">
              <TagsInputItemText />
              <TagsInputItemDelete />
            </TagsInputItem>
            <TagsInputInput placeholder="Add framework…" />
          </TagsInput>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Empty -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Empty</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <TagsInput v-model="empty" class="w-full max-w-sm">
          <TagsInputItem v-for="tag in empty" :key="tag" :value="tag">
            <TagsInputItemText />
            <TagsInputItemDelete />
          </TagsInputItem>
          <TagsInputInput placeholder="Type and press Enter…" />
        </TagsInput>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
