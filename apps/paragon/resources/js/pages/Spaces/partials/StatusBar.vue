<script setup lang="ts">
const props = defineProps<{
    itemCount: number
}>();
</script>

<template>
    <footer class="flex h-header-height-sm shrink-0 items-center justify-between gap-2 border-t border-border px-4">
        <span class="whitespace-nowrap text-xs text-foreground-muted">{{ props.itemCount }} items</span>
        <slot />
    </footer>
</template>

<style></style>
