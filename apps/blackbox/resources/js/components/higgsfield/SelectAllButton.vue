<script setup lang="ts">
import { Sparkles } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";

defineProps<{ state: { selecting: boolean } }>();
defineEmits<{ select: [event: MouseEvent] }>();
</script>

<template>
  <!-- Select all -->
  <Button
    type="button"
    variant="primary"
    size="default"
    class="h-10"
    :loading="state.selecting"
    :aria-busy="state.selecting"
    @pointerdown.stop
    @pointerup.stop
    @keydown.stop
    @keyup.stop
    @click.stop.prevent="$emit('select', $event)"
  >
    <Sparkles aria-hidden="true"/>
    Select all
  </Button>
</template>
