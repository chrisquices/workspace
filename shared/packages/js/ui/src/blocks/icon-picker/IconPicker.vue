<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { computed, ref, useTemplateRef, watch } from "vue"
import { icons, Search } from "@lucide/vue"
import { useVirtualizer } from "workspace-packages/ui-engines/virtualize/vue"
import { Button } from "workspace-packages/ui/button"
import { Grid } from "workspace-packages/ui/grid"
import { InputGroup, InputGroupAddon, InputGroupInput } from "workspace-packages/ui/input-group"
import { cn } from "workspace-packages/ui/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()

const selected = defineModel<string | null>()
const search = ref("")
const names = Object.keys(icons) as (keyof typeof icons)[]
const matches = computed(() => {
  const query = search.value.toLowerCase().replace(/[\s_-]+/g, "")
  return query ? names.filter(name => name.toLowerCase().includes(query)) : names
})

const viewport = useTemplateRef<HTMLDivElement>("viewport")
const grid = useTemplateRef<InstanceType<typeof Grid>>("grid")
const { state } = useVirtualizer<keyof typeof icons>({
  element: () => grid.value?.$el,
  config: () => ({
    items: { data: matches.value, getItemKey: name => name },
    layout: { strategy: "virtual" },
    viewport: { scrollElement: viewport.value ?? undefined },
  }),
})

watch(search, () => viewport.value?.scrollTo(0, 0))
</script>

<template>
  <div data-slot="icon-picker" :class="cn('flex w-full min-w-0 flex-col gap-3', props.class)">
    <InputGroup>
      <InputGroupInput v-model="search" type="search" placeholder="Search for Icon" aria-label="Search for Icon" />
      <InputGroupAddon>
        <Search aria-hidden="true" />
      </InputGroupAddon>
    </InputGroup>

    <div ref="viewport" class="h-64 overflow-y-auto overscroll-contain">
      <Grid ref="grid" item-size="2.5rem" class="gap-1" :style="state?.containerStyle">
        <Button
          v-for="{ item: name } in state?.items"
          :key="name"
          type="button"
          size="icon"
          :variant="selected === name ? 'primary' : 'ghost'"
          class="aspect-square size-full focus-visible:ring-inset"
          :title="name"
          :aria-label="name"
          :aria-pressed="selected === name"
          @click="selected = name"
        >
          <component :is="icons[name]" class="size-5" aria-hidden="true" />
        </Button>
      </Grid>
      <p v-if="!matches.length" role="status" class="grid h-full place-items-center text-sm text-foreground-muted">
        No icons found
      </p>
    </div>
  </div>
</template>
