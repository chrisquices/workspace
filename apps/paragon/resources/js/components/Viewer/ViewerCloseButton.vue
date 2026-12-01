<script setup lang="ts">
import { X } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";

const emit = defineEmits<{ close: [] }>();
</script>

<template>
    <!-- Close viewer -->
    <Tooltip>
        <TooltipTrigger as-child>
            <Button type="button" variant="ghost" size="icon" aria-label="Close viewer" @click.exact="emit('close')">
                <X aria-hidden="true" />
                <span class="sr-only">Close viewer</span>
            </Button>
        </TooltipTrigger>

        <TooltipContent side="top" class="z-60">Close viewer</TooltipContent>
    </Tooltip>
</template>

<style></style>
