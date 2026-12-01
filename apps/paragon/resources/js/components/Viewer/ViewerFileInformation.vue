<script setup lang="ts">
import { Info, X } from "@lucide/vue";
import { computed, ref, useId, useTemplateRef } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "workspace-packages/ui/card";
import { FileMetadata } from "workspace-packages/ui/file-metadata";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import ViewerFileTools from "@/components/Viewer/ViewerFileTools.vue";
import type { ViewerFile } from "@/components/Viewer/types";

const props = defineProps<{
    file: ViewerFile
    source: string
}>();
const open = defineModel<boolean>({ default: false });
const toolsOpen = ref(false);
const toolsTarget = useTemplateRef<HTMLElement>("toolsTarget");
const metadataId = useId();
const toggleLabel = computed(function () {
    return open.value ? "Hide Information" : "Show Information";
});

function toggleMetadata(): void {
    open.value = !open.value;
}
</script>

<template>
    <div class="flex h-full min-h-0 flex-col items-end gap-2">
        <div class="flex w-full shrink-0 items-center justify-between">
            <ViewerFileTools v-model:open="toolsOpen" class="pointer-events-auto" :file="props.file" :source="props.source" :actions-target="toolsTarget" />

            <!-- File information -->
            <Tooltip>
                <TooltipTrigger as-child>
                    <Button type="button" variant="secondary" size="icon" class="pointer-events-auto shrink-0" :aria-label="toggleLabel" :aria-controls="metadataId" :aria-expanded="open" @click.exact="toggleMetadata()">
                        <span class="relative size-4" aria-hidden="true">
                            <Info class="absolute inset-0 size-4 transition-[opacity,rotate,scale] duration-150 motion-reduce:transition-none" :class="open ? 'scale-75 rotate-45 opacity-0' : 'scale-100 rotate-0 opacity-100'" />
                            <X class="absolute inset-0 size-4 transition-[opacity,rotate,scale] duration-150 motion-reduce:transition-none" :class="open ? 'scale-100 rotate-0 opacity-100' : 'scale-75 -rotate-45 opacity-0'" />
                        </span>
                        <span class="sr-only">File information</span>
                    </Button>
                </TooltipTrigger>

                <TooltipContent side="top" class="z-60">{{ toggleLabel }}</TooltipContent>
            </Tooltip>
        </div>

        <!-- File Information -->
        <Card v-show="open || toolsOpen" class="pointer-events-auto w-full min-h-0 max-w-72 shrink gap-0 overflow-hidden border-0 bg-popover/90 text-foreground shadow-popover ring-1 ring-border ring-inset backdrop-blur-md solid-surface-none noise-texture-none">
            <CardHeader>
                <CardTitle>{{ open ? 'File Information' : 'File Tools' }}</CardTitle>
            </CardHeader>

            <CardContent class="min-h-0 gap-3 overflow-y-auto overscroll-contain px-3 pt-1 pb-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset" data-viewer-keyboard role="region" :aria-label="open ? 'File Information' : 'File Tools'" tabindex="0">
                <!-- File metadata -->
                <FileMetadata v-show="open" :id="metadataId" class="[&_dd]:wrap-anywhere [&_dd]:whitespace-normal [&_dt]:wrap-anywhere [&_dt]:whitespace-normal" :metadata="props.file.metadata ?? {Name: props.file.name}" />

                <div v-show="toolsOpen" ref="toolsTarget"></div>
            </CardContent>
        </Card>
    </div>
</template>

<style></style>
