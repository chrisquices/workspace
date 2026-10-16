<script setup lang="ts">
import {RouterLink, useRoute} from 'vue-router';

const route = useRoute();
</script>

<template>
    <section class="max-w-xl space-y-4 py-8">
        <h1 class="text-2xl font-medium tracking-tight">
            {{ route.meta.engine ? 'Demo unavailable' : 'Page not found' }}
        </h1>
        <p class="text-sm leading-6 text-foreground-muted">
            {{ route.meta.engine ? 'This engine demo is currently unavailable.' : 'This page does not exist.' }}
        </p>
        <RouterLink to="/components/button" class="inline-block text-sm underline underline-offset-4">
            Browse components
        </RouterLink>
    </section>
</template>
