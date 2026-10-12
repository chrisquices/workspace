<script setup lang="ts">
defineProps<{ title: string; description?: string; eyebrow?: string }>()
</script>
<template>
  <main class="h-full overflow-y-auto">
    <div class="mx-auto flex w-full max-w-6xl flex-col gap-7 px-4 py-7 sm:px-8 lg:py-10">
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div class="max-w-2xl space-y-2">
          <p v-if="eyebrow" class="text-xs font-medium text-muted-foreground">{{ eyebrow }}</p>
          <h1 class="text-2xl font-semibold tracking-tight sm:text-3xl">{{ title }}</h1>
          <p v-if="description" class="text-sm leading-relaxed text-muted-foreground">
            {{ description }}
          </p>
        </div>
        <div v-if="$slots.actions" class="flex flex-wrap gap-2"><slot name="actions" /></div>
      </header>
      <slot />
    </div>
  </main>
</template>
