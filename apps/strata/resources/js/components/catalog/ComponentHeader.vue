<script setup lang="ts">
import {useRoute} from "vue-router"
import { computed } from "vue"

const props = defineProps<{
  eyebrow?: string
}>()

const route = useRoute()
const eyebrow = computed(() => props.eyebrow ?? (route.path.startsWith("/engines/") ? "Engine" : "Component"))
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
