<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from "workspace-packages/ui/card";
import { FileDetails } from "@/components/File";
import type { ViewerFile } from "@/components/Viewer/types";

const props = defineProps<{
    file: ViewerFile
    isTrash: boolean
}>();

const emit = defineEmits<{
    preview: [uid: string]
    rename: [uid: string]
    download: [uid: string]
    "delete-file": [uid: string]
}>();
</script>

<template>
    <div class="flex h-full min-h-0 flex-col items-end">
        <!-- File Details -->
        <Card class="pointer-events-auto max-h-full min-h-0 w-full max-w-72 overflow-hidden">
            <CardHeader class="sr-only">
                <CardTitle>File Details</CardTitle>
            </CardHeader>

            <CardContent class="min-h-0 overflow-y-auto overscroll-contain pt-2 outline-hidden" data-viewer-keyboard role="region" aria-label="File Details" tabindex="0">
                <FileDetails
                    :file="props.file"
                    :tags="props.file.tags ?? []"
                    @preview="emit('preview', $event)"
                    :is-trash="props.isTrash"
                    @rename="emit('rename', $event)"
                    @download="emit('download', $event)"
                    @delete-file="emit('delete-file', $event)" />
            </CardContent>
        </Card>
    </div>
</template>

<style></style>
