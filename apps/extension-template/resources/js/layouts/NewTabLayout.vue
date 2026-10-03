<script setup lang="ts">
import 'vue-sonner/style.css'
import {Toaster} from 'vue-sonner'
</script>

<template>
  <Toaster/>

  <main class="relative flex h-svh min-h-0 flex-col overflow-y-auto ambient-background">
    <slot/>
  </main>
</template>
