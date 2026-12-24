<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { inject } from "vue";
import { cn } from "#ui/utils.js";
import { Input, type InputVariants } from "#ui/primitives/input/index.js";
import { inputGroupSizeKey } from "#ui/primitives/input-group/context.js";

const props = defineProps<{
    class?: HTMLAttributes["class"]
    size?: InputVariants["size"]
}>();

const groupSize = inject(inputGroupSizeKey, undefined);
</script>

<template>
    <Input
        data-slot="input-group-control"
        :size="props.size ?? groupSize"
        :class="cn(
            'h-full flex-1 border-0 bg-none shadow-none focus-visible:ring-0',
            props.class,
        )"
    />
</template>
