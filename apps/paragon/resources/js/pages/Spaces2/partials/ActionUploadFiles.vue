<script setup lang="ts">
import { ChevronDown } from "@lucide/vue";
</script>

<template>
    <Button type="button" variant="ghost" variant-on-hover="ghost" size="sm" class="min-w-0 rounded-full text-sm px-0!" :title="item.title" aria-current="page">
        <span class="truncate">{{ item.title }}</span>
        <ChevronDown aria-hidden="true" />
    </Button>
</template>

<style></style>
