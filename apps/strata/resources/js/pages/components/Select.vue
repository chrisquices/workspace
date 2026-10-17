<script setup lang="ts">
import { ref } from 'vue'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from 'workspace-packages/ui/select'
import { Label } from 'workspace-packages/ui/label'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const food = ref('')
const zone = ref('pst')
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Select</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A dropdown for choosing a single value from a list — with grouping, labels, and keyboard support.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- Apple -->
        <Select v-model="food">
          <SelectTrigger class="w-56">
            <SelectValue placeholder="Select a food" />
          </SelectTrigger>

          <SelectContent>

            <SelectGroup>
              <SelectLabel>Fruits</SelectLabel>
              <SelectItem value="apple">Apple</SelectItem>
              <SelectItem value="banana">Banana</SelectItem>
              <SelectItem value="blueberry">Blueberry</SelectItem>
            </SelectGroup>

            <!-- Separator -->
            <SelectSeparator />

            <SelectGroup>
              <SelectLabel>Vegetables</SelectLabel>
              <SelectItem value="carrot">Carrot</SelectItem>
              <SelectItem value="spinach">Spinach</SelectItem>
              <SelectItem value="broccoli" disabled>Broccoli (out of stock)</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- With label -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>With label</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="flex flex-col gap-4">
          <Label for="zone">Timezone</Label>

          <!-- Pacific (PST) -->
          <Select id="zone" v-model="zone">
            <SelectTrigger class="w-56">
              <SelectValue placeholder="Select a timezone" />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="pst">Pacific (PST)</SelectItem>

              <SelectItem value="mst">Mountain (MST)</SelectItem>

              <SelectItem value="est">Eastern (EST)</SelectItem>

              <SelectItem value="gmt">London (GMT)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Disabled -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Disabled</ComponentItemSectionTitle>
      <ComponentItemSectionExample>

        <!-- Option A -->
        <Select disabled>
          <SelectTrigger class="w-56">
            <SelectValue placeholder="Disabled" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="a">Option A</SelectItem>
          </SelectContent>
        </Select>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
