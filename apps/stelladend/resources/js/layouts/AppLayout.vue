<script setup lang="ts">
import 'vue-sonner/style.css';
import { Toaster } from 'vue-sonner';
import { TooltipProvider } from 'escore-packages/ui/tooltip';
import Topbar from '@/layouts/Topbar.vue';
</script>

<template>

  <TooltipProvider>

    <!-- Application Shell -->
    <div class="relative flex h-svh min-h-0 flex-col overflow-hidden ambient-background">

      <!-- Topbar -->
      <Topbar />

      <!-- Page Content -->
      <main class="relative min-h-0 flex-1 overflow-y-auto">
        <div class="relative mx-auto flex min-h-full w-full max-w-9xl flex-col px-4 pt-4 pb-2 sm:px-4 sm:pt-6">
          <slot />
        </div>
      </main>

      <Toaster />
    </div>
  </TooltipProvider>
</template>
