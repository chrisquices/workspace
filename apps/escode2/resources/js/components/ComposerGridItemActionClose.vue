<script setup lang="ts">
import { GridItemActionRemove } from "workspace-packages/ui/grid";

const props = defineProps<{
  disabled?: boolean;
}>();

const emit = defineEmits<{
  click: [event: MouseEvent];
}>();
</script>

<template>

  <!-- eslint-disable-next-line strata/require-grid-structure -- This wrapper is rendered inside ComposerGridItemAction. -->
  <GridItemActionRemove :disabled="props.disabled" @click="emit('click', $event)" />
</template>
