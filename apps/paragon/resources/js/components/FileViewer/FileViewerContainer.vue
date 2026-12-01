<script setup lang="ts">
import { TooltipProvider } from "workspace-packages/ui/tooltip";
</script>

<template>
    <section data-slot="file-viewer-container" class="flex size-full min-h-0 min-w-0 flex-col overflow-hidden rounded-[inherit] bg-surface text-foreground">
        <TooltipProvider>
            <slot />
        </TooltipProvider>
    </section>
</template>

<style></style>
