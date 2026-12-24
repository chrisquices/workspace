<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { cn } from "../../utils.js";
import { Button } from "../button/index.js";
import DialogClose from "./DialogClose.vue";

const props = withDefaults(defineProps<{
    class?: HTMLAttributes["class"]
    showCloseButton?: boolean
}>(), {
    showCloseButton: false,
});
</script>

<template>
    <div
        data-slot="dialog-footer"
        :class="cn('flex flex-col-reverse gap-3 sm:flex-row sm:justify-end', props.class)"
    >
        <slot />
        <DialogClose v-if="showCloseButton" as-child>
            <Button variant="outline">
                Close
            </Button>
        </DialogClose>
    </div>
</template>
