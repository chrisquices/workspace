<script setup lang="ts">
import { FloatingActionBar } from "@/components/blocks/floating-action-bar";
import { Spinner } from "@/components/primitives/spinner";
</script>

<template>
    <FloatingActionBar ref="floatingActionBar" key="floating-action-bar" class="text-sm" role="status">

        <!-- Preparing download -->
        <Spinner aria-hidden="true" />
        <span>Preparing download</span>
    </FloatingActionBar>
</template>

<style></style>
