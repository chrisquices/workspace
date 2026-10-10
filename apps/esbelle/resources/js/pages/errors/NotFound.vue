<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { ArrowRight, Sparkles } from '@lucide/vue';
import { Button } from 'workspace-packages/ui/button';
import { index as library } from '@/routes/library';

defineProps<{
  status: number;
}>();
</script>

<template>
  <Head title="Page not found" />

  <section class="flex flex-1 flex-col items-center justify-center px-5 py-12 text-center sm:px-8">
    <div class="w-full max-w-md">

      <!-- Esbelle Brand -->
      <div class="mb-10 flex items-center justify-center gap-3">
        <span class="grid size-10 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-raised">
          <Sparkles class="size-5" aria-hidden="true" />
        </span>
        <span class="text-base font-semibold tracking-[0.18em] text-foreground">ESBELLE</span>
      </div>

      <p class="text-7xl font-semibold tracking-tight text-primary sm:text-8xl">{{ status }}</p>
      <h1 class="mt-6 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        We couldn’t find that page.
      </h1>
      <p class="mt-4 text-sm leading-6 text-foreground-muted">
        The link may have changed, or the page may have moved.
        <br />
        Let’s get you back to your library.
      </p>

      <!-- Back to Library -->
      <Button as-child size="lg" class="mt-8">
        <Link :href="library()">
          Back to Library
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </div>
  </section>
</template>
