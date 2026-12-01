<script setup lang="ts">
import { Copy, Download, Share2 } from "@lucide/vue";
import { useSupported } from "@vueuse/core";
import { Button } from "workspace-packages/ui/button";
import { toast } from "workspace-packages/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import type { ViewerFile } from "@/components/Viewer/types";
import { downloadFile } from "@/lib/paragon";

const props = defineProps<{
    file: Pick<ViewerFile, "uid" | "name">
    source: string
}>();

</script>

<template>
    <div data-slot="viewer-file-tools" class="flex flex-col gap-1.5" role="group" aria-label="File Tools">
        <!-- Download File -->
        <Tooltip>
            <TooltipTrigger as-child>
                <Button type="button" variant="secondary" size="sm">
                    <Download aria-hidden="true" />
                    <span class="truncate">Download File</span>
                </Button>
            </TooltipTrigger>

            <TooltipContent side="top">Download File</TooltipContent>
        </Tooltip>
    </div>
</template>

<style></style>
