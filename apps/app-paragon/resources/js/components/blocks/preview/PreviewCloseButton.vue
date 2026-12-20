<script setup lang="ts">
import { X } from "@lucide/vue";
import { Button } from "@/components/primitives/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/primitives/tooltip";

const emit = defineEmits<{ close: [] }>();
</script>

<template>

    <!-- Close Preview -->
    <Tooltip>
        <TooltipTrigger as-child>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Close Preview" @click.exact="emit('close')">
                <X aria-hidden="true" />
                <span class="sr-only">Close Preview</span>
            </Button>
        </TooltipTrigger>

        <TooltipContent side="top">Close Preview</TooltipContent>
    </Tooltip>
</template>

<style></style>
