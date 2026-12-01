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
        <!-- Previous -->
        <Tooltip>
            <TooltipTrigger as-child>
                <Button type="button" variant="ghost" size="icon" class="w-control-height-sm sm:w-control-height" aria-label="Previous" :disabled="index <= 0" @click.exact="navigate(-1)">
                    <ChevronLeft aria-hidden="true" />
                    <span class="sr-only">Previous</span>
                </Button>
            </TooltipTrigger>

            <TooltipContent side="top" class="z-60">Previous</TooltipContent>
        </Tooltip>

        <span class="min-w-10 text-center text-xs tabular-nums text-foreground-muted sm:min-w-12" role="status">{{ index + 1 }} / {{ props.count }}</span>

        <!-- Next -->
        <Tooltip>
            <TooltipTrigger as-child>
                <Button type="button" variant="ghost" size="icon" class="w-control-height-sm sm:w-control-height" aria-label="Next" :disabled="index >= props.count - 1" @click.exact="navigate(1)">
                    <ChevronRight aria-hidden="true" />
                    <span class="sr-only">Next</span>
                </Button>
            </TooltipTrigger>

            <TooltipContent side="top" class="z-60">Next</TooltipContent>
        </Tooltip>
    </nav>
</template>

<style></style>
