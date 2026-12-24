<script setup lang="ts">
import type { AlertDialogTitleProps } from "reka-ui";
import type { HTMLAttributes } from "vue";
import { reactiveOmit } from "@vueuse/core";
import { AlertDialogTitle } from "reka-ui";
import { cn } from "../../utils.js";

const props = defineProps<AlertDialogTitleProps & { class?: HTMLAttributes["class"] }>();

const delegatedProps = reactiveOmit(props, "class");
</script>

<template>
    <AlertDialogTitle
        data-slot="alert-dialog-title"
        v-bind="delegatedProps"
        :class="cn('text-lg font-semibold items-center justify-center flex min-w-0 text-center mt-2', props.class)"
    >
        <slot />
    </AlertDialogTitle>
</template>
