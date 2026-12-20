<script setup lang="ts">
import { Files } from "@lucide/vue";
import { Badge } from "@/components/primitives/badge";

const props = defineProps<{
    count: number
}>();
</script>

<template>

    <!-- Item count -->
    <Badge as="span" variant="ghost" variant-on-hover="ghost" class="text-foreground-subtle">
        <Files aria-hidden="true" />
        <span>{{ props.count }} {{ props.count === 1 ? 'item' : 'items' }}</span>
    </Badge>
</template>

<style></style>
