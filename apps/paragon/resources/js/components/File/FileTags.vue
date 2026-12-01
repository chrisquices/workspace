<script setup lang="ts">
import { Badge } from "workspace-packages/ui/badge";
import ItemSectionHeading from "@/components/ItemSectionHeading.vue";

const props = defineProps<{
    tags: readonly string[]
}>();
</script>

<template>
    <div class="flex flex-col gap-4">
        <ItemSectionHeading label="Tags" />
        <div class="flex flex-wrap gap-1.5">
            <!-- Tag -->
            <Badge v-for="tag in props.tags" :key="tag" as="span" variant="secondary" class="hover:tone-accent">
                {{ tag }}
            </Badge>
        </div>
    </div>
</template>
