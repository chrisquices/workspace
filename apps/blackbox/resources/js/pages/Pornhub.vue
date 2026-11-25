<script setup lang="ts">
import {ref} from 'vue'
import {Button} from 'workspace-packages/ui/button'
import {toast} from 'vue-sonner'
import SiteSettingsPanel from '@components/sidepanel/SiteSettingsPanel.vue'
import {KEY_PORNHUB_VIEWED_RESET} from '@/config/storage-keys'
import {settingsRepository} from '@repositories/settings-repository'

// region --- Viewed history ------------------------------------------------------------------------------------------
const clearing = ref(false)

async function clearViewedVideos() {
  if (clearing.value) return
  clearing.value = true
  try {
    await settingsRepository.update(KEY_PORNHUB_VIEWED_RESET, crypto.randomUUID())
    toast.success('Viewed video history cleared.')
  } catch {
    toast.error('Could not clear viewed videos. Try again.')
  } finally {
    clearing.value = false
  }
}
// endregion
</script>

<template>
  <SiteSettingsPanel site="pornhub" title="Pornhub">
    <Button type="button" variant="outline" :disabled="clearing" @click="clearViewedVideos">Clear viewed videos</Button>
  </SiteSettingsPanel>
</template>
