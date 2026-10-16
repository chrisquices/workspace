<script setup lang="ts">
import {RouterLink} from 'vue-router';
</script>

<template>
    <section class="max-w-xl space-y-4 py-8">
        <h1 class="text-2xl font-medium tracking-tight">
            Page not found
        </h1>
        <p class="text-sm leading-6 text-foreground-muted">
            This page does not exist.
        </p>
        <RouterLink to="/components/button" class="inline-block text-sm underline underline-offset-4">
            Browse components
        </RouterLink>
    </section>
</template>
