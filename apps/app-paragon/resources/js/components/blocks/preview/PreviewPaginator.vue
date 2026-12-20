<script setup lang="ts">
import { ChevronLeft, ChevronRight } from "@lucide/vue";
import { Button } from "@/components/primitives/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/primitives/tooltip";

const props = defineProps<{
    count: number
    index: number
}>();

const emit = defineEmits<{ navigate: [direction: -1 | 1] }>();
</script>

<template>
    <nav v-if="props.count > 1" class="flex items-center gap-1 sm:gap-2" data-slot="preview-paginator" aria-label="Browse files">

        <!-- Previous -->
        <Tooltip>
            <TooltipTrigger as-child>
                <Button type="button" variant="ghost" size="icon" class="text-foreground-muted" :disabled="props.index <= 0" aria-label="Previous" @click.exact="emit('navigate', -1)">
                    <ChevronLeft aria-hidden="true" />
                    <span class="sr-only">Previous</span>
                </Button>
            </TooltipTrigger>

            <TooltipContent side="top">Previous</TooltipContent>
        </Tooltip>

        <span class="min-w-10 text-center text-xs tabular-nums text-foreground-muted sm:min-w-12" role="status">{{ props.index + 1 }} / {{ props.count }}</span>

        <!-- Next -->
        <Tooltip>
            <TooltipTrigger as-child>
                <Button type="button" variant="ghost" size="icon" class="text-foreground-muted" :disabled="props.index >= props.count - 1" aria-label="Next" @click.exact="emit('navigate', 1)">
                    <ChevronRight aria-hidden="true" />
                    <span class="sr-only">Next</span>
                </Button>
            </TooltipTrigger>

            <TooltipContent side="top">Next</TooltipContent>
        </Tooltip>
    </nav>
</template>

<style></style>
