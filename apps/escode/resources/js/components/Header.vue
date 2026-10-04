<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "workspace-packages/ui/utils";

const props = defineProps<{
  class?: HTMLAttributes["class"];
}>();
</script>

<template>
  <header
    :class="[cn( 'flex h-header-height shrink-0 items-center gap-2 border-b border-border px-4 text-foreground-muted', props.class, )]">
    <slot />
  </header>
</template>
