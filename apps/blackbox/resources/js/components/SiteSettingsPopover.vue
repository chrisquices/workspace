<script setup lang="ts">
import {Settings} from '@lucide/vue'
import {Button} from 'workspace-packages/ui/button'
import {Popover, PopoverContent, PopoverTrigger} from 'workspace-packages/ui/popover'
import SiteSettings from '@components/sidepanel/SiteSettings.vue'
import type {useSiteSettings} from '@composables/useSiteSettings'

defineProps<{rows: ReturnType<typeof useSiteSettings>}>()
</script>

<template>
  <Popover>
    <PopoverTrigger as-child>
      <Button variant="outline"><Settings/> Settings</Button>
    </PopoverTrigger>
    <PopoverContent align="end" aria-label="Display settings"><SiteSettings :rows="rows"/></PopoverContent>
  </Popover>
</template>
