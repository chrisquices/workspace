import {registerComfyVideoExpiry} from './resources/js/services/comfyui-retention-service.js'
import {registerTikTokDownloads} from './resources/js/services/tiktok-service.js'
import {registerXDownloads} from './resources/js/services/x-service.js'
import {registerInstagramDownloads} from './resources/js/services/instagram-service.js'
import {registerFacebookDownloads} from './resources/js/services/facebook-service.js'
import {registerWhatsAppDownloads} from './resources/js/services/whatsapp-service.js'
import {startDevelopmentReload} from './resources/js/services/development-service.js'
import {registerFeedScheduler} from './resources/js/services/feed-scheduler-service.js'
import {registerHiggsfieldChime} from './resources/js/services/higgsfield-service.js'
import {registerYouTubeDownloads} from './resources/js/services/youtube-download-service.js'
import { registerPornhubTabAudio } from "@services/pornhub-service.js";

import {registerSiteSettings} from './resources/js/services/site-settings-service.js'

registerSiteSettings()
registerPornhubTabAudio();

if (__BLACKBOX_DEVELOPMENT__) startDevelopmentReload(__BLACKBOX_DEVELOPMENT__)

registerComfyVideoExpiry()
registerTikTokDownloads()
registerXDownloads()
registerInstagramDownloads()
registerFacebookDownloads()
registerWhatsAppDownloads()
registerFeedScheduler()
registerHiggsfieldChime()
registerYouTubeDownloads()

chrome.sidePanel
  .setPanelBehavior({openPanelOnActionClick: true})
  .catch(function (error) {
    console.error('Blackbox could not enable the side panel:', error)
  })

chrome.runtime.onInstalled.addListener(() => {
  console.info('Blackbox installed')
})

async function toggleSidepanel(tab) {
  const windowId = tab?.windowId ?? (await chrome.windows.getLastFocused()).id

  if (!Number.isInteger(windowId) || windowId < 0) return

  // Read live contexts so the toggle also works after the service worker restarts.
  const panels = await chrome.runtime.getContexts({
    contextTypes: ['SIDE_PANEL'],
    windowIds: [windowId],
  })

  if (panels.length > 0) {
    await chrome.sidePanel.close({windowId})
  } else {
    await chrome.sidePanel.open({windowId})
  }
}

chrome.commands.onCommand.addListener((command, tab) => {
  if (command !== 'toggle-sidepanel') return

  toggleSidepanel(tab).catch(function (error) {
    console.error('Blackbox could not toggle the side panel:', error)
  })
})
