<script setup lang="ts">
import { ChevronLeft, ChevronRight } from "@lucide/vue";
import { reactive } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";

const props = defineProps<{
    count: number
    modelValue: number
}>();

const emit = defineEmits<{ "update:modelValue": [value: number] }>();

const pagination = reactive({
    navigate(direction: -1 | 1): void {
        const nextIndex = props.modelValue + direction;

        if (nextIndex >= 0 && nextIndex < props.count) {
            emit("update:modelValue", nextIndex);
        }
    },
});
</script>

<template>
    <nav v-if="props.count > 1" class="flex items-center gap-1 sm:gap-2" data-slot="file-viewer-paginator" aria-label="Browse files">

        <!-- Previous -->
        <Tooltip>
            <TooltipTrigger as-child>
                <Button type="button" variant="ghost" size="icon" class="text-foreground-muted" :disabled="props.modelValue <= 0" aria-label="Previous" @click.exact="pagination.navigate(-1)">
                    <ChevronLeft aria-hidden="true" />
                    <span class="sr-only">Previous</span>
                </Button>
            </TooltipTrigger>

            <TooltipContent side="top">Previous</TooltipContent>
        </Tooltip>

        <span class="min-w-10 text-center text-xs tabular-nums text-foreground-muted sm:min-w-12" role="status">{{ props.modelValue + 1 }} / {{ props.count }}</span>

        <!-- Next -->
        <Tooltip>
            <TooltipTrigger as-child>
                <Button type="button" variant="ghost" size="icon" class="text-foreground-muted" :disabled="props.modelValue >= props.count - 1" aria-label="Next" @click.exact="pagination.navigate(1)">
                    <ChevronRight aria-hidden="true" />
                    <span class="sr-only">Next</span>
                </Button>
            </TooltipTrigger>

            <TooltipContent side="top">Next</TooltipContent>
        </Tooltip>
    </nav>
</template>

<style></style>
