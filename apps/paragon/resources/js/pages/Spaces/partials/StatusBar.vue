<script setup lang="ts">
const props = defineProps<{
    itemCount: number
}>();
</script>

<template>
    <footer class="flex h-header-height-sm shrink-0 items-center border-t border-border px-4">
        <span class="whitespace-nowrap text-xs text-foreground-muted">{{ props.itemCount }} items</span>
    </footer>
</template>

<style></style>
