<script setup lang="ts">
import { X } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";

const emit = defineEmits<{ close: [] }>();
</script>

<template>
    <!-- Close viewer -->
    <Button type="button" variant="ghost" size="icon" title="Close viewer" aria-label="Close viewer" @click.exact="emit('close')">
        <X aria-hidden="true" />
        <span class="sr-only">Close viewer</span>
    </Button>
</template>

<style></style>
