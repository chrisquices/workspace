<script setup lang="ts">
import { X } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";

const emit = defineEmits<{ close: [] }>();
</script>

<template>

    <!-- Close File Viewer -->
    <Tooltip>
        <TooltipTrigger as-child>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Close File Viewer" @click.exact="emit('close')">
                <X aria-hidden="true" />
                <span class="sr-only">Close File Viewer</span>
            </Button>
        </TooltipTrigger>

        <TooltipContent side="top">Close File Viewer</TooltipContent>
    </Tooltip>
</template>

<style></style>
