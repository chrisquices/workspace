<script setup lang="ts">
import {onMounted, onUnmounted, ref} from 'vue'
import {SidepanelContent, SidepanelMain} from '@components/sidepanel'
import SidepanelLayout from '@layouts/SidepanelLayout.vue'
import {isChatGPTUrl} from '@services/chatgpt-service'
import {isTikTokUrl} from '@services/tiktok-service'
import {isXUrl} from '@services/x-service'
import {isInstagramUrl} from '@services/instagram-service'
import {isFacebookUrl} from '@services/facebook-service'
import {isWhatsAppUrl} from '@services/whatsapp-service'
import Chatgpt from '@pages/Chatgpt.vue'
import Tiktok from '@pages/Tiktok.vue'
import X from '@pages/X.vue'
import Instagram from '@pages/Instagram.vue'
import Facebook from '@pages/Facebook.vue'
import Whatsapp from '@pages/Whatsapp.vue'

const activeSite = ref(null)
const activeTab = ref(null)

function resolveSiteFromUrl(url) {
  if (isChatGPTUrl(url)) return 'chatgpt'
  if (isTikTokUrl(url)) return 'tiktok'
  if (isXUrl(url)) return 'x'
  if (isInstagramUrl(url)) return 'instagram'
  if (isFacebookUrl(url)) return 'facebook'
  if (isWhatsAppUrl(url)) return 'whatsapp'

  return null
}

async function syncActiveTab() {
  const [tab] = await chrome.tabs.query({active: true, currentWindow: true})
  activeTab.value = tab ?? null
  activeSite.value = resolveSiteFromUrl(tab?.url)
}

function handleActiveTabChange() {
  syncActiveTab()
}

function handleTabUpdate(tabId, changeInfo, tab) {
  if (tabId !== activeTab.value?.id && !tab.active) return
  if (!changeInfo.url && changeInfo.status !== 'complete') return

  syncActiveTab()
}

onMounted(function () {
  if (typeof chrome === 'undefined' || !chrome.tabs) {
    activeSite.value = 'chatgpt'

    return
  }

  syncActiveTab()
  chrome.tabs.onActivated.addListener(handleActiveTabChange)
  chrome.tabs.onUpdated.addListener(handleTabUpdate)
})

onUnmounted(function () {
  if (typeof chrome === 'undefined' || !chrome.tabs) return

  chrome.tabs.onActivated.removeListener(handleActiveTabChange)
  chrome.tabs.onUpdated.removeListener(handleTabUpdate)
})
</script>

<template>
  <SidepanelLayout>
    <KeepAlive>
      <Chatgpt v-if="activeSite === 'chatgpt'" :active-tab="activeTab"/>
      <Tiktok v-else-if="activeSite === 'tiktok'"/>
      <X v-else-if="activeSite === 'x'"/>
      <Instagram v-else-if="activeSite === 'instagram'"/>
      <Facebook v-else-if="activeSite === 'facebook'"/>
      <Whatsapp v-else-if="activeSite === 'whatsapp'"/>
    </KeepAlive>

    <SidepanelMain v-if="!activeSite">
      <SidepanelContent class="flex items-center">
        <div class="w-full">
          <span
            class="bg-sidebar-accent text-foreground-subtle border-sidebar-border mb-6 grid size-10 place-items-center rounded-lg border text-sm font-semibold"
            aria-hidden="true"
          >
            —
          </span>
          <p class="text-foreground-muted text-[10px] font-semibold tracking-widest uppercase">No integration</p>
          <h1 class="mt-1 text-lg font-semibold">No controls for this page</h1>
          <p class="text-foreground-muted mt-2 max-w-72 text-sm leading-relaxed">
            Open ChatGPT, TikTok, X, Instagram, Facebook, or WhatsApp to see its control panel.
          </p>
        </div>
      </SidepanelContent>
    </SidepanelMain>
  </SidepanelLayout>
</template>
