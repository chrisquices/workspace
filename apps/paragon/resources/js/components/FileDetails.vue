<script setup lang="ts">
import { Download, Pencil, Scan, Share2, Trash2 } from "@lucide/vue";
import { computed } from "vue";
import { Badge } from "workspace-packages/ui/badge";
import { Button } from "workspace-packages/ui/button";
import { KeyValueList } from "workspace-packages/ui/key-value-list";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import ItemSectionHeading from "@/components/ItemSectionHeading.vue";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    file: SpaceItem
    isTrash: boolean
    tags: readonly string[]
}>();

const emit = defineEmits<{
    preview: [uid: string]
    rename: [item: SpaceItem]
    download: [item: SpaceItem]
    "delete-file": [item: SpaceItem]
}>();

const actions = computed(function () {
    const file = props.file;

    return [
        { label: "Preview", icon: Scan, run: file.type === "folder" ? undefined : () => emit("preview", file.uid) },
        { label: "Rename", icon: Pencil, run: () => emit("rename", file) },
        { label: "Share", icon: Share2, run: undefined },
        { label: "Download", icon: Download, run: props.isTrash ? undefined : () => emit("download", file) },
        { label: props.isTrash ? "Delete Permanently" : "Delete", icon: Trash2, run: () => emit("delete-file", file) },
    ];
});
</script>

<template>
    <div class="flex flex-col gap-4">
        <ItemSectionHeading label="Actions" />
        <div class="grid gap-2">
            <div class="grid grid-cols-5 gap-2">
                <!-- File action -->
                <Tooltip v-for="action in actions" :key="action.label">
                    <TooltipTrigger as-child>
                        <Button type="button" variant="secondary" size="sm" class="aria-disabled:cursor-default aria-disabled:opacity-50" :aria-label="action.label" :aria-disabled="!action.run" @click.exact="action.run?.()">
                            <component :is="action.icon" aria-hidden="true" />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>{{ action.label }}</TooltipContent>
                </Tooltip>
            </div>

            <!-- Open in Paragon Agent -->
            <Button type="button" variant="secondary" size="sm" disabled>
                <span>Open in Paragon Agent</span>
            </Button>
        </div>

        <ItemSectionHeading label="Properties" />
        <FileMetadata :metadata="props.file.metadata" />
        <KeyValueList :entries="props.file.metadata" />

        <ItemSectionHeading label="Tags" />
        <div class="flex flex-wrap gap-1.5">
            <!-- Tag -->
            <Badge v-for="tag in props.tags" :key="tag" as="span" variant="secondary" class="hover:tone-accent">
                {{ tag }}
            </Badge>
        </div>

        <ItemSectionHeading label="Tools" />
    </div>
</template>
