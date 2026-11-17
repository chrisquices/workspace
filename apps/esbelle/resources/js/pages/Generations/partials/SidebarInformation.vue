<script setup lang="ts">
import { Button } from "workspace-packages/ui/button";
import { Sidebar, SidebarContent, SidebarHeader } from "workspace-packages/ui/sidebar";
import ItemThumbnail from "@/pages/Generations/partials/ItemThumbnail.vue";
import { formatGenerationCost } from "@/lib/generations";
import type { Generation } from "@/types/generation";

const props = defineProps<{
    item: Generation
}>();

const emit = defineEmits<{
    preview: []
}>();
</script>

<template>
    <Sidebar side="right" class="w-full lg:w-sidebar-width" collapsible="none">
        <SidebarHeader>
            <h2 class="font-medium">Generation details</h2>
        </SidebarHeader>

        <SidebarContent class="gap-5 p-4">
            <div class="aspect-square overflow-hidden rounded-lg">
                <ItemThumbnail :key="props.item.uuid" :item="props.item" />
            </div>

            <!-- View image -->
            <Button v-if="props.item.status === 'succeeded' && props.item.imageUrl && !props.item.imageExpired" type="button" variant="secondary" @click="emit('preview')">
                <span>View image</span>
            </Button>

            <p class="whitespace-pre-wrap break-words text-sm">{{ props.item.prompt }}</p>

            <dl class="grid grid-cols-2 gap-3 text-sm">
                <dt class="text-foreground-muted">Status</dt>
                <dd class="capitalize">{{ props.item.status }}</dd>
                <dt class="text-foreground-muted">Size</dt>
                <dd>{{ props.item.size }}</dd>
                <dt class="text-foreground-muted">Quality</dt>
                <dd class="capitalize">{{ props.item.quality }}</dd>
                <dt class="text-foreground-muted">Estimated cost</dt>
                <dd class="break-all">{{ formatGenerationCost(props.item.estimatedCost) }}</dd>
                <dt class="text-foreground-muted">Actual cost</dt>
                <dd class="break-all">{{ formatGenerationCost(props.item.actualCost) }}</dd>
                <dt class="text-foreground-muted">Created</dt>
                <dd>
                    <time :datetime="props.item.createdAt ?? undefined">{{ props.item.createdAtFormatted }}</time>
                </dd>
            </dl>

            <p v-if="props.item.errorMessage" class="text-sm text-destructive" role="alert">{{ props.item.errorMessage }}</p>
        </SidebarContent>
    </Sidebar>
</template>

<style></style>
