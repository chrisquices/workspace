<script setup lang="ts">
import {Toaster} from 'vue-sonner';
</script>

<template>
  <div class="ambient-background relative flex h-svh">
    <Toaster/>

    <div class="flex min-h-0 min-w-0 flex-1 flex-col">

      <main class="flex min-h-0 min-w-0 flex-1">
        <slot/>
      </main>

    </div>

  </div>
</template>
