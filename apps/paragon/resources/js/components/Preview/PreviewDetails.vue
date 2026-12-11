<script setup lang="ts">
import { reactive } from "vue";
import { Card, CardContent, CardHeader, CardTitle } from "workspace-packages/ui/card";
import { FileDetails } from "@/components/File";
import type { PreviewItem } from "@/components/Preview/types";
import { useLocalPreference } from "@/lib/local-preferences";

const props = defineProps<{
    file: PreviewItem
    isTrash: boolean
}>();

const emit = defineEmits<{
    "open-preview": [uid: string]
    "rename": [uid: string]
    "download": [uid: string]
    "delete-file": [uid: string]
}>();

const details = reactive({
    collapsedSections: useLocalPreference("preview.sidebar-details.collapsed-sections"),
});
</script>

<template>
    <div class="flex h-full min-h-0 flex-col items-end">

        <!-- File Details -->
        <Card class="pointer-events-auto max-h-full min-h-0 w-full max-w-72 overflow-hidden bg-popover">
            <CardHeader class="sr-only">
                <CardTitle>File Details</CardTitle>
            </CardHeader>

            <CardContent class="min-h-0 overflow-y-auto overscroll-contain pt-2 outline-hidden" data-preview-keyboard role="region" tabindex="0" aria-label="File Details">
                <FileDetails
                    v-model:collapsed-sections="details.collapsedSections"
                    :tags="props.file.tags ?? []"
                    :file="props.file"
                    @open-preview="emit('open-preview', $event)"
                    :is-trash="props.isTrash"
                    @rename="emit('rename', $event)"
                    @download="emit('download', $event)"
                    @delete-file="emit('delete-file', $event)" />
            </CardContent>
        </Card>
    </div>
</template>

<style></style>
