<script setup lang="ts">
import { Caption } from "@/components/primitives/caption";

const props = defineProps<{
    asChild?: boolean
}>();
</script>

<template>
    <div class="relative flex items-center gap-1 px-4">
        <Caption :as-child="props.asChild" class="min-w-0 flex-1 justify-start gap-2 px-0! py-2 hover:text-foreground aria-[current=true]:text-foreground [&_svg]:size-4">
            <slot />
        </Caption>

        <slot name="action" />
    </div>
</template>

<style></style>
