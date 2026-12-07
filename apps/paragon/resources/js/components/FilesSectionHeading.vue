<script setup lang="ts">
import { Caption } from "workspace-packages/ui/caption";

const props = defineProps<{
    label: string
}>();
</script>

<template>
    <div class="flex items-center gap-3">

        <!-- Section heading -->
        <Caption as="h2">
            <span class="sr-only" aria-hidden="true">Section heading</span>
            <span>{{ props.label }}</span>
        </Caption>

        <span class="flex-1 border-t border-border-faint" aria-hidden="true" />
    </div>
</template>

<style></style>
