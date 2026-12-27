<script setup lang="ts">
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "lib-strata/ui/primitives/tooltip";

const props = defineProps<{
    message?: string
    portalTarget?: HTMLElement
}>();
</script>

<template>
    <TooltipProvider :delay-duration="150" :disable-hoverable-content="true">

        <!-- Download Error -->
        <Tooltip :disabled="!props.message">
            <TooltipTrigger as-child>
                <slot />
            </TooltipTrigger>

            <TooltipContent v-if="props.message" class="max-w-[min(28rem,calc(100vw-2rem))] font-sans whitespace-pre-wrap text-start text-wrap [overflow-wrap:anywhere]" :portal-target="props.portalTarget">
                {{ props.message }}
            </TooltipContent>
        </Tooltip>
    </TooltipProvider>
</template>

<style></style>
