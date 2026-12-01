<script setup lang="ts">
import { ChevronUp, Wrench } from "@lucide/vue";
import { useId } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";

const open = defineModel<boolean>({ default: false });
const toolsId = useId();

function toggleTools(): void {
    open.value = !open.value;
}
</script>

<template>
    <div data-slot="viewer-file-tools" class="@container relative">
        <!-- File tools -->
        <Tooltip>
            <TooltipTrigger as-child>
                <Button type="button" variant="secondary" size="sm" class="shadow-popover" :aria-controls="toolsId" :aria-expanded="open" @click.exact="toggleTools()">
                    <Wrench aria-hidden="true" />
                    <span class="sr-only @min-[8rem]:not-sr-only">File tools</span>
                    <ChevronUp class="hidden transition-transform motion-reduce:transition-none @min-[8rem]:block" :class="{'rotate-180': open}" aria-hidden="true" />
                </Button>
            </TooltipTrigger>

            <TooltipContent side="top" class="z-60">File tools</TooltipContent>
        </Tooltip>

        <div v-show="open" :id="toolsId" class="absolute bottom-full left-0 mb-2 flex w-max max-h-[50dvh] flex-col items-start gap-2 overflow-y-auto overscroll-contain p-1 [&>*]:shrink-0 [&>*]:rounded-full [&>*]:shadow-popover" role="group" aria-label="Available file tools">
            <slot />
        </div>
    </div>
</template>

<style></style>
