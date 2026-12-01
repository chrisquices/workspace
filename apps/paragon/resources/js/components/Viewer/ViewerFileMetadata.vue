<script setup lang="ts">
import { Info, X } from "@lucide/vue";
import { computed, useId } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { FileMetadata } from "workspace-packages/ui/file-metadata";

const props = defineProps<{
    metadata: Record<string, string | number>
}>();
const open = defineModel<boolean>({ default: false });
const metadataId = useId();
const toggleLabel = computed(function () {
    return open.value ? "Close file information" : "Show file information";
});

function toggleMetadata(): void {
    open.value = !open.value;
}
</script>

<template>
    <section
        data-slot="viewer-file-metadata"
        class="pointer-events-auto flex min-h-control-height max-w-full shrink flex-col overflow-hidden rounded-lg"
        :class="{'w-full bg-popover/90 shadow-popover ring-1 ring-border ring-inset backdrop-blur-md': open}">
        <header class="flex shrink-0 items-center justify-end">
            <h3 v-if="open" class="mr-auto ml-3 text-sm font-medium">File information</h3>

            <!-- File information -->
            <Tooltip>
                <TooltipTrigger as-child>
                    <Button type="button" :variant="open ? 'ghost' : 'secondary'" size="icon" class="shrink-0" :aria-label="toggleLabel" :aria-controls="metadataId" :aria-expanded="open" @click.exact="toggleMetadata()">
                        <span class="relative size-4" aria-hidden="true">
                            <Info class="absolute inset-0 size-4 transition-[opacity,rotate,scale] duration-150 motion-reduce:transition-none" :class="open ? 'scale-75 rotate-45 opacity-0' : 'scale-100 rotate-0 opacity-100'" />
                            <X class="absolute inset-0 size-4 transition-[opacity,rotate,scale] duration-150 motion-reduce:transition-none" :class="open ? 'scale-100 rotate-0 opacity-100' : 'scale-75 -rotate-45 opacity-0'" />
                        </span>
                        <span class="sr-only">File information</span>
                    </Button>
                </TooltipTrigger>

                <TooltipContent side="top" class="z-60">{{ toggleLabel }}</TooltipContent>
            </Tooltip>
        </header>

        <div v-show="open" :id="metadataId" class="min-h-0 overflow-y-auto overscroll-contain px-3 pt-1 pb-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset" data-viewer-keyboard role="region" aria-label="File information" tabindex="0">
            <!-- File metadata -->
            <FileMetadata class="[&_dd]:wrap-anywhere [&_dd]:whitespace-normal [&_dt]:wrap-anywhere [&_dt]:whitespace-normal" :metadata="props.metadata" />
        </div>
    </section>
</template>

<style></style>
