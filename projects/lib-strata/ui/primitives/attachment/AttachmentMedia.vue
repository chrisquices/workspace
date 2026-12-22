<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import type { AttachmentMediaVariants } from "./index.js";
import { cn } from "../../utils.js";
import { attachmentMediaVariants } from "./index.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
    variant?: AttachmentMediaVariants["variant"]
}>();
</script>

<template>
    <div
        data-slot="attachment-media"
        :data-variant="variant"
        :class="cn(attachmentMediaVariants({ variant: variant }), props.class)"
    >
        <slot />
    </div>
</template>
