<script setup lang="ts">
import GuestLayout from '@/layouts/GuestLayout.vue';

defineProps<{
    title?: string;
    description?: string;
}>();
</script>

<template>
    <GuestLayout>
        <section
            class="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8"
        >
            <div class="w-full max-w-sm">
                <header class="mb-8">
                    <h1 class="text-3xl font-semibold tracking-tight">
                        {{ title }}
                    </h1>
                    <p class="text-foreground-muted mt-2 text-sm leading-6">
                        {{ description }}
                    </p>
                </header>
                <slot />
            </div>
        </section>
    </GuestLayout>
</template>
