<script setup lang="ts">
import {Tooltip, TooltipContent, TooltipProvider, TooltipTrigger} from 'workspace-packages/ui/tooltip'

defineProps<{
  message?: string
  portalTarget?: HTMLElement
}>()
</script>

<template>
  <TooltipProvider :delay-duration="150" :disable-hoverable-content="true">
    <Tooltip :disabled="!message">
      <TooltipTrigger as-child><slot/></TooltipTrigger>
      <TooltipContent v-if="message" :portal-target="portalTarget" class="max-w-[min(28rem,calc(100vw-2rem))] font-sans whitespace-pre-wrap text-start text-wrap [overflow-wrap:anywhere]">
        {{ message }}
      </TooltipContent>
    </Tooltip>
  </TooltipProvider>
</template>
