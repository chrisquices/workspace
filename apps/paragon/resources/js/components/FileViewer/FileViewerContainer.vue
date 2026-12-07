<script setup lang="ts">
import { TooltipProvider } from "workspace-packages/ui/tooltip";
</script>

<template>
    <section class="flex size-full min-h-0 min-w-0 flex-col overflow-hidden" data-slot="file-viewer-container">
        <TooltipProvider>
            <slot />
        </TooltipProvider>
    </section>
</template>

<style></style>
