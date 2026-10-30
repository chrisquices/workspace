<script setup lang="ts">
import { LoaderCircle } from "@lucide/vue";
import { Progress } from "workspace-packages/ui/progress";

defineProps<{
  status: "unavailable" | "idle" | "queued" | "generating" | "upscaling" | "complete" | "error";
  progress?: number;
  error?: string;
}>();
</script>

<template>
  <div v-if="status !== 'idle'" class="flex flex-col gap-2 py-1 text-xs text-foreground-muted" role="status" aria-live="polite">
    <span v-if="status === 'unavailable'">Generation service not connected</span>
    <span v-else-if="status === 'error'" class="text-destructive">{{ error || 'Something went wrong. Please try again.' }}</span>
    <span v-else-if="status === 'complete'">Complete</span>
    <template v-else>
      <span class="flex items-center gap-2">
        <LoaderCircle class="size-3 animate-spin" />
        {{ status === 'queued' ? 'Queued…' : status === 'upscaling' ? 'Upscaling…' : 'Generating…' }}
        <span v-if="progress !== undefined" class="ml-auto">{{ Math.round(progress) }}%</span>
      </span>
      <Progress v-if="progress !== undefined" :model-value="progress" aria-label="Generation progress" />
    </template>
  </div>
</template>
