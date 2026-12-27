<script setup lang="ts">
import { Sparkles } from "@lucide/vue";
import { Button } from "lib-strata/ui/primitives/button";

const props = defineProps<{
    state: { selecting: boolean }
}>();

defineEmits<{ select: [event: MouseEvent] }>();
</script>

<template>

    <!-- Select All -->
    <Button type="button" variant="primary" size="default" class="h-10" :loading="props.state.selecting" :aria-busy="props.state.selecting" @click.stop.prevent="$emit('select', $event)" @keydown.stop @keyup.stop @pointerdown.stop @pointerup.stop>
        <Sparkles aria-hidden="true" />
        <span>Select All</span>
    </Button>
</template>

<style></style>
