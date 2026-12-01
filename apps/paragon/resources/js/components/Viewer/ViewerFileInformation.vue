<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from "workspace-packages/ui/card";
import { KeyValueList } from "workspace-packages/ui/key-value-list";
import ViewerFileTools from "@/components/Viewer/ViewerFileTools.vue";
import type { ViewerFile } from "@/components/Viewer/types";

const props = defineProps<{
    file: ViewerFile
    source: string
}>();
</script>

<template>
    <div class="flex h-full min-h-0 flex-col items-end">
        <div class="pointer-events-auto w-full max-w-72 overflow-y-auto overscroll-contain outline-hidden" data-viewer-keyboard role="region" aria-label="File Information" tabindex="0">
            <!-- File Information -->
            <Card>
                <CardHeader class="sr-only">
                    <CardTitle>File Information</CardTitle>
                </CardHeader>

                <CardContent class="pt-2">
                    <KeyValueList :entries="props.file.metadata ?? {Name: props.file.name}" />
                    <ViewerFileTools :file="props.file" :source="props.source" />
                </CardContent>
            </Card>
        </div>
    </div>
</template>

<style></style>
