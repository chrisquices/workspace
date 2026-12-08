<script setup lang="ts">
import { Bot, Download, Pencil, Scan, Share2, Trash2 } from "@lucide/vue";
import { computed } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    file: Pick<SpaceItem, "uid" | "name"> & { type?: SpaceItem["type"] }
    isTrash: boolean
}>();

const emit = defineEmits<{
    "open-file-viewer": [uid: string]
    "rename": [item: typeof props.file]
    "download": [item: typeof props.file]
    "delete-file": [item: typeof props.file]
}>();

const actions = computed(function () {
    const file = props.file;

    return [
        {
            label: "Open in File Viewer",
            icon: Scan,
            run: file.type === "folder" ? undefined : function () { return (emit("open-file-viewer", file.uid)); },
        },
        {
            label: "Rename",
            icon: Pencil,

            run: function () { return (emit("rename", file)); },
        },
        {
            label: "Share",
            icon: Share2,
            run: undefined,
        },
        {
            label: "Download",
            icon: Download,
            run: props.isTrash ? undefined : function () { return (emit("download", file)); },
        },
        {
            label: props.isTrash ? "Delete Permanently" : "Delete",
            icon: Trash2,

            run: function () { return (emit("delete-file", file)); },
        },
    ];
});
</script>

<template>
    <div class="grid gap-2">
        <div class="grid grid-cols-5 gap-2">

            <!-- File action -->
            <Tooltip v-for="action in actions" :key="action.label">
                <TooltipTrigger as-child>
                    <Button type="button" variant="secondary" size="icon" class="w-full aria-disabled:cursor-default aria-disabled:opacity-50" :aria-label="action.label" :aria-disabled="!action.run" @click.exact="action.run?.()">
                        <span class="sr-only">File action</span>
                        <component :is="action.icon" aria-hidden="true" />
                    </Button>
                </TooltipTrigger>

                <TooltipContent>{{ action.label }}</TooltipContent>
            </Tooltip>
        </div>

        <!-- Open in Paragon Agent -->
        <Button type="button" variant="secondary" size="icon-sm" class="w-full" disabled>
            <Bot aria-hidden="true" />
            <span class="sr-only">Open in Paragon Agent</span>
        </Button>
    </div>
</template>

<style></style>
