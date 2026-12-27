<script setup lang="ts">
import "vue-sonner/style.css";
import { Toaster } from "vue-sonner";
import { Sidepanel } from "@components/sidepanel";
</script>

<template>
    <Toaster />
    <div class="relative flex h-svh min-h-0 flex-col overflow-hidden ambient-background">
        <Sidepanel>
            <slot />
        </Sidepanel>
    </div>
</template>

<style></style>
