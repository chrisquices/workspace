<script setup lang="ts">
import { Badge } from "workspace-packages/ui/badge";

const props = defineProps<{
    tags: readonly string[]
}>();
</script>

<template>
    <div class="flex flex-wrap gap-1.5">

        <!-- Tag -->
        <Badge v-for="tag in props.tags" :key="tag" as="span" variant="secondary" variant-on-hover="accent">
            {{ tag }}
        </Badge>
    </div>
</template>

<style></style>
