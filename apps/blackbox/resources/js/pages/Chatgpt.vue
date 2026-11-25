<script setup lang="ts">
import SiteSettings from '@components/sidepanel/SiteSettings.vue'
import {useSiteSettings} from '@composables/useSiteSettings'
import {computed, onMounted, ref} from 'vue'
import {Button} from 'workspace-packages/ui/button'
import {Card, CardContent} from 'workspace-packages/ui/card'
import {Field, FieldLabel} from 'workspace-packages/ui/field'
import {OverflowGroup} from 'workspace-packages/ui/overflow-group'
import {Separator} from 'workspace-packages/ui/separator'
import {Spinner} from 'workspace-packages/ui/spinner'
import {Switch} from 'workspace-packages/ui/switch'
import {Textarea} from 'workspace-packages/ui/textarea'
import FileLibrary from '@components/files/FileLibrary.vue'
import {
  SidepanelContent,
  SidepanelHeader,
  SidepanelMain,
  SidepanelMenu,
  SidepanelSection,
  SidepanelSectionContent,
  SidepanelSectionHeader,
  SidepanelSectionTitle,
  SidepanelTitle,
} from '@components/sidepanel'
import {useStoredSetting} from '@composables/useStoredSetting'
import {useChatgptAutomation} from '@composables/useChatgptAutomation'
import {
  KEY_CHATGPT_AUTOMATE_PROMPT,
  KEY_CHATGPT_AUTOMATE_AUTO_RESTART,
  KEY_CHATGPT_AUTOMATE_AUTO_DOWNLOAD,
} from '@/config/storage-keys'

const props = defineProps({
  activeTab: {
    type: Object,
    default: null,
  },
})

// region --- Display settings -----------------------------------------------------------------------------------------
const displaySettings = useSiteSettings('chatgpt')
// endregion

// region --- Selected Menu --------------------------------------------------------------------------------------------
const selectedMenu = ref('general')
const chatGptMenuItems = [
  {value: 'general', label: 'General'},
  {value: 'automate', label: 'Automate'},
]

// endregion

// region --- Automation Settings --------------------------------------------------------------------------------------
const prompt = useStoredSetting({key: KEY_CHATGPT_AUTOMATE_PROMPT, defaultValue: ''})
const autoRestart = useStoredSetting({key: KEY_CHATGPT_AUTOMATE_AUTO_RESTART, defaultValue: true})
const autoDownload = useStoredSetting({key: KEY_CHATGPT_AUTOMATE_AUTO_DOWNLOAD, defaultValue: true})
const settings = [prompt, autoRestart, autoDownload]
const settingsError = computed(() => settings.find((setting) => setting.error)?.error)
const automation = useChatgptAutomation(() => props.activeTab, () => ({
  autoRestart: autoRestart.value,
  autoDownload: autoDownload.value,
}))

async function retrySettings() {
  await Promise.all(settings.filter((setting) => setting.error).map((setting) =>
    setting.ready ? setting.set(setting.value) : setting.get(),
  ))
}

onMounted(() => Promise.all(settings.map((setting) => setting.get())))
// endregion
</script>

<template>
  <SidepanelMain>

    <!-- ChatGPT -->
    <SidepanelHeader>
      <SidepanelTitle>ChatGPT</SidepanelTitle>
    </SidepanelHeader>

    <SidepanelMenu aria-label="ChatGPT menu">
      <OverflowGroup v-model="selectedMenu" :items="chatGptMenuItems" label="ChatGPT menu" more-label="More ChatGPT menu items"/>
    </SidepanelMenu>

    <SidepanelContent>
      <SidepanelSection v-if="selectedMenu === 'general'">

        <!-- Settings -->
        <SidepanelSectionHeader>
          <SidepanelSectionTitle>Settings</SidepanelSectionTitle>
        </SidepanelSectionHeader>

        <SidepanelSectionContent>
          <SiteSettings :rows="displaySettings"/>
        </SidepanelSectionContent>
      </SidepanelSection>

      <SidepanelSection v-show="selectedMenu === 'automate'">

        <!-- Automation -->
        <SidepanelSectionHeader>
          <SidepanelSectionTitle>Automation</SidepanelSectionTitle>
        </SidepanelSectionHeader>

        <SidepanelSectionContent>

          <!-- Automation -->
          <Card>
            <CardContent>
              <FileLibrary v-show="displaySettings.showFiles.setting.value"/>

              <!-- Prompt -->
              <Field v-show="displaySettings.showPrompt.setting.value">
                <FieldLabel for="chatgpt-automate-prompt">Prompt</FieldLabel>
                <Textarea id="chatgpt-automate-prompt" :model-value="prompt.value" :disabled="!prompt.ready" placeholder="Enter a prompt…" :rows="6" class="min-h-32 resize-y" @update:model-value="prompt.set"/>
              </Field>

              <!-- Auto-restart -->
              <Field orientation="horizontal">
                <FieldLabel for="chatgpt-automate-auto-restart">Auto-restart</FieldLabel>
                <Switch id="chatgpt-automate-auto-restart" :model-value="autoRestart.value" :disabled="!autoRestart.ready" @update:model-value="autoRestart.set"/>
              </Field>

              <!-- Auto-download -->
              <Field orientation="horizontal">
                <FieldLabel for="chatgpt-automate-auto-download">Auto-download</FieldLabel>
                <Switch id="chatgpt-automate-auto-download" :model-value="autoDownload.value" :disabled="!autoDownload.ready" @update:model-value="autoDownload.set"/>
              </Field>

              <div v-if="settingsError" class="grid justify-items-start gap-2">
                <p role="alert" class="text-sm text-destructive-foreground">{{ settingsError }}</p>

                <!-- Retry -->
                <Button type="button" variant="outline" size="sm" @click="retrySettings">Retry</Button>
              </div>

              <div class="grid gap-2">

                <!-- Stop -->
                <Button v-if="automation.state.isProcessing" type="button" variant="destructive" @click="automation.stop">
                  <Spinner aria-hidden="true"/>
                  Stop
                </Button>

                <!-- Start -->
                <Button v-else type="button" variant="primary" :disabled="!autoRestart.ready || !autoDownload.ready" @click="automation.start">Start</Button>
                <p role="status" aria-live="polite" class="text-center text-xs text-foreground-muted">{{ automation.state.status }}</p>
                <p v-if="automation.state.error" role="alert" class="text-sm text-destructive-foreground">{{ automation.state.error }}</p>
              </div>

            </CardContent>
          </Card>
        </SidepanelSectionContent>
      </SidepanelSection>

      <!-- Separator -->
      <Separator/>

    </SidepanelContent>
  </SidepanelMain>
</template>
