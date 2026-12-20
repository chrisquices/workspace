<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from "@/components/primitives/card";
import FileDetails from "@/components/blocks/file/FileDetails.vue";
import type { PreviewActions, PreviewItem } from "@/components/blocks/preview/types";

const props = defineProps<{
    selectedFile: PreviewItem
    actions: PreviewActions
}>();

</script>

<template>

    <!-- Floating file details -->
    <Card class="pointer-events-auto max-h-full min-h-0 w-full max-w-72 overflow-hidden bg-popover">
        <CardHeader class="sr-only">
            <CardTitle>File Details</CardTitle>
        </CardHeader>

        <CardContent class="min-h-0 overflow-y-auto overscroll-contain pt-2 outline-hidden" data-preview-keyboard role="region" tabindex="0" aria-label="File Details">
            <FileDetails
                ref="fileDetails"
                key="file-details"
                preview
                :selected-file="props.selectedFile"
                :is-trash="props.actions.isTrash"
                @rename="props.actions.rename(props.selectedFile)"
                @download="props.actions.download?.(props.selectedFile)"
                @delete="props.actions.deleteFile(props.selectedFile)" />
        </CardContent>
    </Card>
</template>

<style></style>
