<script setup lang="ts">
import { Info } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";

const emit = defineEmits<{
    toggle: []
}>();
</script>

<template>

    <!-- File Details Trigger -->
    <Tooltip>
        <TooltipTrigger as-child>
            <Button type="button" variant="ghost" size="icon" title="File Details" aria-label="File Details" @click.exact="emit('toggle')">
                <Info />
                <span class="sr-only">File Details</span>
            </Button>
        </TooltipTrigger>

        <TooltipContent>File Details</TooltipContent>
    </Tooltip>
</template>

<style></style>
