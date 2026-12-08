<script setup lang="ts">
import { Info } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";

const props = defineProps<{
    open: boolean
}>();

const emit = defineEmits<{
    toggle: []
}>();
</script>

<template>

    <!-- Details -->
    <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle" :aria-expanded="props.open" @click.exact="emit('toggle')">
        <Info aria-hidden="true" />
        <span>Details</span>
    </Button>
</template>

<style></style>
