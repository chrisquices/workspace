<script setup lang="ts">
import { Caption } from "workspace-packages/ui/caption"
</script>

<template>
  <Caption as="h3" variant="muted" class="font-mono tracking-[0.14em]">
    <slot />
  </Caption>
</template>
