<script setup lang="ts">
import { ChevronLeft, ChevronRight } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";

const props = defineProps<{ count: number }>();
const index = defineModel<number>({ required: true });

function navigate(direction: -1 | 1): void {
    const nextIndex = index.value + direction;

    if (nextIndex >= 0 && nextIndex < props.count) {
        index.value = nextIndex;
    }
}
</script>

<template>
    <nav v-if="props.count > 1" data-slot="viewer-paginator" class="flex items-center gap-1 sm:gap-2" aria-label="Browse files">
        <!-- Previous file -->
        <Tooltip>
            <TooltipTrigger as-child>
                <Button type="button" variant="ghost" size="icon" class="w-control-height-sm sm:w-control-height" aria-label="Previous file" :disabled="index <= 0" @click.exact="navigate(-1)">
                    <ChevronLeft aria-hidden="true" />
                    <span class="sr-only">Previous file</span>
                </Button>
            </TooltipTrigger>

            <TooltipContent side="top" class="z-60">Previous file</TooltipContent>
        </Tooltip>

        <span class="min-w-10 text-center text-xs tabular-nums text-foreground-muted sm:min-w-12" role="status">{{ index + 1 }} / {{ props.count }}</span>

        <!-- Next file -->
        <Tooltip>
            <TooltipTrigger as-child>
                <Button type="button" variant="ghost" size="icon" class="w-control-height-sm sm:w-control-height" aria-label="Next file" :disabled="index >= props.count - 1" @click.exact="navigate(1)">
                    <ChevronRight aria-hidden="true" />
                    <span class="sr-only">Next file</span>
                </Button>
            </TooltipTrigger>

            <TooltipContent side="top" class="z-60">Next file</TooltipContent>
        </Tooltip>
    </nav>
</template>

<style></style>
