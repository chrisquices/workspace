<script setup lang="ts">
import { usePage } from "@inertiajs/vue3"
import { computed } from "vue"

const props = defineProps<{
  eyebrow?: string
}>()

const page = usePage()
const eyebrow = computed(() => props.eyebrow ?? (page.url.startsWith("/engines/") ? "Engine" : "Component"))
</script>

<template>
  <div class="border-b border-border-faint pb-6">
    <p class="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-foreground-subtle">
      {{ eyebrow }}
    </p>
    <div class="mt-3">
      <slot />
    </div>
  </div>
</template>
