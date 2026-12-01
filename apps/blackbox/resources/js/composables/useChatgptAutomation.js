import {onBeforeUnmount, onDeactivated, onMounted, reactive, watch} from 'vue'
import {createChatgptAutomation} from '@services/chatgpt-automation-service'

export function useChatgptAutomation(getTab, getSettings) {
  const state = reactive({isProcessing: false, status: 'Idle', error: ''})
  const automation = createChatgptAutomation({
    getSettings,
    onChange: (nextState) => Object.assign(state, nextState),
  })
  const syncPanelVisibility = () => {
    if (document.visibilityState !== 'visible') automation.stop()
  }
  const stopWhenClosed = (info) => {
    if (info.windowId === getTab()?.windowId) automation.stop()
  }

  // A run belongs to the visible panel and the conversation where Start was clicked.
  watch([() => getTab()?.id, () => getTab()?.url?.split(/[?#]/)[0]], () => automation.stop())
  onDeactivated(automation.stop)
  onMounted(() => {
    document.addEventListener('visibilitychange', syncPanelVisibility)
    window.addEventListener('pagehide', automation.stop)
    globalThis.chrome?.sidePanel?.onClosed?.addListener(stopWhenClosed)
  })
  onBeforeUnmount(() => {
    automation.stop()
    document.removeEventListener('visibilitychange', syncPanelVisibility)
    window.removeEventListener('pagehide', automation.stop)
    globalThis.chrome?.sidePanel?.onClosed?.removeListener(stopWhenClosed)
  })

  return {
    state,
    start: () => {
      if (document.visibilityState === 'visible') void automation.start(getTab())
    },
    stop: automation.stop,
  }
}
