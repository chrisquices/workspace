<script setup lang="ts">
import { TooltipProvider } from "@/components/primitives/tooltip";
</script>

<template>
    <section class="flex size-full min-h-0 min-w-0 flex-col overflow-hidden" data-slot="preview-container">
        <TooltipProvider>
            <slot />
        </TooltipProvider>
    </section>
</template>

<style></style>
