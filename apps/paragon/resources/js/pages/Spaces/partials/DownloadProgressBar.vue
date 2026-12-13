<script setup lang="ts">
import { FloatingActionBar } from "@/components/FloatingActionBar";
import { Spinner } from "workspace-packages/ui/spinner";
</script>

<template>
    <FloatingActionBar ref="floatingActionBar" key="floating-action-bar" role="status" class="text-sm">
        <Spinner aria-hidden="true" />
        <span>Preparing download</span>
    </FloatingActionBar>
</template>

<style></style>
