<script setup lang="ts">
import { ref } from 'vue'
import { Check, ChevronsUpDown } from '@lucide/vue'
import { Combobox, ComboboxAnchor, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxItemIndicator, ComboboxList, ComboboxTrigger, ComboboxViewport } from 'workspace-packages/ui/combobox'
import ComponentContent from '@/components/catalog/ComponentContent.vue'
import ComponentHeader from '@/components/catalog/ComponentHeader.vue'
import ComponentHeaderTitle from '@/components/catalog/ComponentHeaderTitle.vue'
import ComponentHeaderDescription from '@/components/catalog/ComponentHeaderDescription.vue'
import ComponentItemSection from '@/components/catalog/ComponentItemSection.vue'
import ComponentItemSectionTitle from '@/components/catalog/ComponentItemSectionTitle.vue'
import ComponentItemSectionExample from '@/components/catalog/ComponentItemSectionExample.vue'

const frameworks = ['Next.js', 'SvelteKit', 'Nuxt.js', 'Remix', 'Astro'].map(f => ({ value: f, label: f }))
const timezones = [
  'Pacific/Midway', 'America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York',
  'America/Sao_Paulo', 'Atlantic/Azores', 'Europe/London', 'Europe/Paris', 'Europe/Moscow',
  'Africa/Cairo', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Shanghai', 'Asia/Tokyo', 'Pacific/Auckland',
].map(z => ({ value: z, label: z }))

const value1 = ref()
const value2 = ref('Nuxt.js')
const value3 = ref()
</script>

<template>

  <!-- Header -->
  <ComponentHeader>
    <ComponentHeaderTitle>Combobox</ComponentHeaderTitle>
    <ComponentHeaderDescription>
      A select with search — type to filter, click or ↑↓ + Enter to choose. The selected item shows a check.
    </ComponentHeaderDescription>
  </ComponentHeader>

  <ComponentContent>

    <!-- Default -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Default</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="max-w-72">
          <Combobox
            v-model="value1"
            v-slot="{ modelValue }">
            <ComboboxAnchor>
              <ComboboxTrigger>
                <span :class="[modelValue ? 'text-foreground' : 'text-foreground-subtle']">
                  {{ modelValue ?? 'Select framework…' }}
                </span>
                <ChevronsUpDown class="size-3.5 shrink-0 text-foreground-muted opacity-70" />
              </ComboboxTrigger>
            </ComboboxAnchor>

            <ComboboxList>
              <ComboboxInput placeholder="Search framework…" />
              <ComboboxEmpty>No framework found.</ComboboxEmpty>
              <ComboboxViewport>
                <ComboboxItem v-for="f in frameworks" :key="f.value" :value="f.value">
                  <span class="flex-1 truncate">{{ f.label }}</span>
                  <ComboboxItemIndicator>
                    <Check class="size-4" />
                  </ComboboxItemIndicator>
                </ComboboxItem>
              </ComboboxViewport>
            </ComboboxList>
          </Combobox>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Preselected -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Preselected</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="max-w-72">
          <Combobox
            v-model="value2"
            v-slot="{ modelValue }">
            <ComboboxAnchor>
              <ComboboxTrigger>
                <span :class="[modelValue ? 'text-foreground' : 'text-foreground-subtle']">
                  {{ modelValue ?? 'Select framework…' }}
                </span>
                <ChevronsUpDown class="size-3.5 shrink-0 text-foreground-muted opacity-70" />
              </ComboboxTrigger>
            </ComboboxAnchor>

            <ComboboxList>
              <ComboboxInput placeholder="Search framework…" />
              <ComboboxEmpty>No framework found.</ComboboxEmpty>
              <ComboboxViewport>
                <ComboboxItem v-for="f in frameworks" :key="f.value" :value="f.value">
                  <span class="flex-1 truncate">{{ f.label }}</span>
                  <ComboboxItemIndicator>
                    <Check class="size-4" />
                  </ComboboxItemIndicator>
                </ComboboxItem>
              </ComboboxViewport>
            </ComboboxList>
          </Combobox>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

    <!-- Long list -->
    <ComponentItemSection>
      <ComponentItemSectionTitle>Long list</ComponentItemSectionTitle>
      <ComponentItemSectionExample>
        <div class="max-w-72">
          <Combobox
            v-model="value3"
            v-slot="{ modelValue }">
            <ComboboxAnchor>
              <ComboboxTrigger>
                <span :class="[modelValue ? 'text-foreground' : 'text-foreground-subtle']">
                  {{ modelValue ?? 'Select timezone…' }}
                </span>
                <ChevronsUpDown class="size-3.5 shrink-0 text-foreground-muted opacity-70" />
              </ComboboxTrigger>
            </ComboboxAnchor>

            <ComboboxList>
              <ComboboxInput placeholder="Search timezone…" />
              <ComboboxEmpty>No timezone found.</ComboboxEmpty>
              <ComboboxViewport>
                <ComboboxItem v-for="z in timezones" :key="z.value" :value="z.value">
                  <span class="flex-1 truncate">{{ z.label }}</span>
                  <ComboboxItemIndicator>
                    <Check class="size-4" />
                  </ComboboxItemIndicator>
                </ComboboxItem>
              </ComboboxViewport>
            </ComboboxList>
          </Combobox>
        </div>
      </ComponentItemSectionExample>
    </ComponentItemSection>

  </ComponentContent>
</template>
