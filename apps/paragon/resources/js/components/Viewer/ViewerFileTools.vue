<script setup lang="ts">
import { ChevronUp, Wrench } from "@lucide/vue";
import { useId } from "vue";
import { Button } from "workspace-packages/ui/button";

const open = defineModel<boolean>({ default: false });
const toolsId = useId();

function toggleTools(): void {
    open.value = !open.value;
}
</script>

<template>
    <div data-slot="viewer-file-tools" class="flex max-w-full min-h-9 shrink flex-col items-end justify-end gap-2">
        <div v-show="open" :id="toolsId" class="pointer-events-auto flex max-w-full min-h-0 flex-col items-end gap-2 overflow-y-auto overscroll-contain p-1 [&>*]:shrink-0 [&>*]:rounded-full [&>*]:shadow-popover" role="group" aria-label="Available file tools">
            <slot />
        </div>

        <!-- File tools -->
        <Button type="button" variant="secondary" size="sm" class="pointer-events-auto shrink-0 shadow-popover" :aria-controls="toolsId" :aria-expanded="open" @click.exact="toggleTools()">
            <Wrench aria-hidden="true" />
            <span>File tools</span>
            <ChevronUp class="transition-transform motion-reduce:transition-none" :class="{'rotate-180': open}" aria-hidden="true" />
        </Button>
    </div>
</template>

<style></style>
