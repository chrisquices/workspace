<script setup lang="ts">
import { Copy, Download, Share2, Wrench, X } from "@lucide/vue";
import { useSupported } from "@vueuse/core";
import { computed } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "workspace-packages/ui/collapsible";
import { toast } from "workspace-packages/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import type { ViewerFile } from "@/components/Viewer/types";
import { downloadFile } from "@/lib/paragon";

const props = defineProps<{
    file: Pick<ViewerFile, "uid" | "name">
    source: string
    actionsTarget: HTMLElement | null
}>();
const open = defineModel<boolean>("open", { default: false });

// region --- Tools toggle ---------------------------------------------------------------------------------------------
const toggleLabel = computed(function () {
    return open.value ? "Hide Tools" : "Show Tools";
});

// endregion

// region --- Download and sharing -------------------------------------------------------------------------------------
const canShare = useSupported(function () {
    return typeof navigator !== "undefined" && typeof navigator.share === "function";
});

function downloadCurrentFile(): void {
    downloadFile(props.file.uid, "original");
}

async function copyFileLink(): Promise<void> {
    try {
        await navigator.clipboard.writeText(new URL(props.source, window.location.origin).href);
        toast.success("File link copied");
    } catch {
        toast.error("Unable to copy the file link.");
    }
}

async function shareCurrentFile(): Promise<void> {
    try {
        await navigator.share({
            title: props.file.name,
            url: new URL(props.source, window.location.origin).href,
        });
    } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;

        toast.error("Unable to share the file link.");
    }
}

// endregion
</script>

<template>
    <Collapsible v-model:open="open" data-slot="viewer-file-tools" class="min-w-0">
        <!-- File Tools -->
        <Tooltip>
            <TooltipTrigger as-child>
                <CollapsibleTrigger as-child>
                    <Button type="button" variant="secondary" size="sm">
                        <span class="relative size-3 shrink-0" aria-hidden="true">
                            <Wrench class="absolute inset-0 size-3 transition-[opacity,rotate,scale] duration-150 motion-reduce:transition-none" :class="open ? 'scale-75 rotate-45 opacity-0' : 'scale-100 rotate-0 opacity-100'" />
                            <X class="absolute inset-0 size-3 transition-[opacity,rotate,scale] duration-150 motion-reduce:transition-none" :class="open ? 'scale-100 rotate-0 opacity-100' : 'scale-75 -rotate-45 opacity-0'" />
                        </span>
                        <span>{{ toggleLabel }}</span>
                    </Button>
                </CollapsibleTrigger>
            </TooltipTrigger>

            <TooltipContent side="top" class="z-60">{{ toggleLabel }}</TooltipContent>
        </Tooltip>

        <Teleport v-if="props.actionsTarget" :to="props.actionsTarget">
            <CollapsibleContent class="flex min-w-0 flex-col gap-1.5 pt-1.5 motion-reduce:animate-none" role="group" aria-label="File Tools">
                <!-- Download File -->
                <Tooltip>
                    <TooltipTrigger as-child>
                        <Button type="button" variant="secondary" size="sm" class="min-w-0 justify-start" @click.exact="downloadCurrentFile()">
                            <Download aria-hidden="true" />
                            <span class="truncate">Download File</span>
                        </Button>
                    </TooltipTrigger>

                    <TooltipContent side="top" class="z-60">Download File</TooltipContent>
                </Tooltip>

                <!-- Copy File Link -->
                <Tooltip>
                    <TooltipTrigger as-child>
                        <Button type="button" variant="secondary" size="sm" class="min-w-0 justify-start" @click.exact="copyFileLink()">
                            <Copy aria-hidden="true" />
                            <span class="truncate">Copy File Link</span>
                        </Button>
                    </TooltipTrigger>

                    <TooltipContent side="top" class="z-60">Copy File Link</TooltipContent>
                </Tooltip>

                <!-- Share File Link -->
                <Tooltip v-if="canShare">
                    <TooltipTrigger as-child>
                        <Button type="button" variant="secondary" size="sm" class="min-w-0 justify-start" @click.exact="shareCurrentFile()">
                            <Share2 aria-hidden="true" />
                            <span class="truncate">Share File Link</span>
                        </Button>
                    </TooltipTrigger>

                    <TooltipContent side="top" class="z-60">Share File Link</TooltipContent>
                </Tooltip>
            </CollapsibleContent>
        </Teleport>
    </Collapsible>
</template>

<style></style>
