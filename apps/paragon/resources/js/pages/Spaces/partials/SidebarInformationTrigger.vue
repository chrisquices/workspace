<script setup lang="ts">
import { Info } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";

const emit = defineEmits<{
    toggle: []
}>();
</script>

<template>

    <!-- Details -->
    <Tooltip>
        <TooltipTrigger as-child>
            <Button type="button" variant="ghost" size="icon-xs" title="Details" aria-label="Details" @click.exact="emit('toggle')">
                <Info />
                <span class="sr-only">Details</span>
            </Button>
        </TooltipTrigger>

        <TooltipContent>Details</TooltipContent>
    </Tooltip>
</template>

<style></style>
