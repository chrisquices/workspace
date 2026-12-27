<script setup lang="ts">
import SiteSettings from "@components/sidepanel/SiteSettings.vue";
import { useSiteSettings } from "@composables/useSiteSettings";
import { computed, onMounted, reactive } from "vue";
import { Button } from "lib-strata/ui/primitives/button";
import { Card, CardContent, CardHeader, CardTitle } from "lib-strata/ui/primitives/card";
import { Field, FieldContent, FieldLabel } from "lib-strata/ui/primitives/field";
import { OverflowGroup } from "lib-strata/ui/primitives/overflow-group";
import { Separator } from "lib-strata/ui/primitives/separator";
import { Spinner } from "lib-strata/ui/primitives/spinner";
import { Switch } from "lib-strata/ui/primitives/switch";
import { Textarea } from "lib-strata/ui/primitives/textarea";
import FileLibrary from "@components/files/FileLibrary.vue";
import { SidepanelContent, SidepanelHeader, SidepanelMain, SidepanelMenu, SidepanelSection, SidepanelSectionContent, SidepanelSectionHeader, SidepanelSectionTitle, SidepanelTitle } from "@components/sidepanel";
import { useStoredSetting } from "@composables/useStoredSetting";
import { useChatgptAutomation } from "@composables/useChatgptAutomation";
import { KEY_CHATGPT_AUTOMATE_PROMPT, KEY_CHATGPT_AUTOMATE_AUTO_RESTART, KEY_CHATGPT_AUTOMATE_AUTO_DOWNLOAD } from "@/config/storage-keys";
import type { ActiveTab } from "@js/types/tabs";

const props = defineProps<{
    activeTab?: ActiveTab | null
}>();

// region --- Display settings -----------------------------------------------------------------------------------------
const displaySettings = reactive(useSiteSettings("chatgpt"));
// endregion
// region --- Selected Menu --------------------------------------------------------------------------------------------
const menu = reactive({
    selected: "general",
    items: [
        {
            value: "general",
            label: "General",
        },
        {
            value: "automate",
            label: "Automate",
        },
    ],
});
// endregion
// region --- Automation Settings --------------------------------------------------------------------------------------
const preferences = reactive({
    prompt: useStoredSetting({
        key: KEY_CHATGPT_AUTOMATE_PROMPT,
        defaultValue: "",
    }),
    autoRestart: useStoredSetting({
        key: KEY_CHATGPT_AUTOMATE_AUTO_RESTART,
        defaultValue: true,
    }),
    autoDownload: useStoredSetting({
        key: KEY_CHATGPT_AUTOMATE_AUTO_DOWNLOAD,
        defaultValue: true,
    }),
    get settings() {
        return [this.prompt, this.autoRestart, this.autoDownload];
    },
    async retry() {
        await Promise.all(preferences.settings
            .filter(function (setting) { return setting.error; })
            .map(function (setting) { return setting.ready ? setting.set(setting.value) : setting.get(); }),
        );
    },
});
const settingsError = computed(() => preferences.settings.find(function (setting) { return setting.error; })?.error);
const automation = reactive(useChatgptAutomation(
    function () { return props.activeTab ?? null; },
    function () {
        return {
            autoRestart: preferences.autoRestart.value,
            autoDownload: preferences.autoDownload.value,
        };
    },
));
onMounted(function () { return Promise.all(preferences.settings.map(function (setting) { return setting.get(); })); });
// endregion
</script>

<template>
    <SidepanelMain>
        <!-- ChatGPT -->
        <SidepanelHeader>
            <SidepanelTitle>ChatGPT</SidepanelTitle>
        </SidepanelHeader>

        <SidepanelMenu aria-label="ChatGPT menu">
            <!-- ChatGPT Menu -->
            <OverflowGroup v-model="menu.selected" :items="menu.items" label="ChatGPT menu" more-label="More ChatGPT menu items" />
        </SidepanelMenu>

        <SidepanelContent>
            <SidepanelSection v-if="menu.selected === 'general'">
                <!-- Settings -->
                <SidepanelSectionHeader>
                    <SidepanelSectionTitle>Settings</SidepanelSectionTitle>
                </SidepanelSectionHeader>

                <SidepanelSectionContent>
                    <SiteSettings
                        ref="siteSettings"
                        key="site-settings"
                        :rows="displaySettings" />
                </SidepanelSectionContent>
            </SidepanelSection>

            <SidepanelSection v-show="menu.selected === 'automate'">
                <!-- Automation -->
                <SidepanelSectionHeader>
                    <SidepanelSectionTitle>Automation</SidepanelSectionTitle>
                </SidepanelSectionHeader>

                <SidepanelSectionContent>
                    <!-- Automation -->
                    <Card>
                        <CardHeader class="sr-only">
                            <CardTitle>Automation</CardTitle>
                        </CardHeader>

                        <CardContent>
                            <FileLibrary
                                v-show="displaySettings.showFiles.setting.value"
                                ref="fileLibrary"
                                key="file-library" />

                            <!-- Prompt -->
                            <Field v-show="displaySettings.showPrompt.setting.value" orientation="vertical" :data-invalid="Boolean(preferences.prompt.error)">
                                <FieldContent>
                                    <FieldLabel for="chatgpt-automate-prompt">Prompt</FieldLabel>
                                    <!-- Prompt -->
                                    <Textarea id="chatgpt-automate-prompt" :rows="6" class="min-h-32 resize-y" :model-value="preferences.prompt.value" placeholder="Enter a Prompt…" :disabled="!preferences.prompt.ready" @update:model-value="preferences.prompt.set" />
                                </FieldContent>
                            </Field>

                            <!-- Auto-Restart -->
                            <Field orientation="horizontal" :data-invalid="Boolean(preferences.autoRestart.error)">
                                <FieldContent>
                                    <FieldLabel for="chatgpt-automate-auto-restart">Auto-Restart</FieldLabel>
                                </FieldContent>

                                <!-- Auto-Restart -->
                                <Switch id="chatgpt-automate-auto-restart" :model-value="preferences.autoRestart.value" :disabled="!preferences.autoRestart.ready" @update:model-value="preferences.autoRestart.set" />
                            </Field>

                            <!-- Auto-Download -->
                            <Field orientation="horizontal" :data-invalid="Boolean(preferences.autoDownload.error)">
                                <FieldContent>
                                    <FieldLabel for="chatgpt-automate-auto-download">Auto-Download</FieldLabel>
                                </FieldContent>

                                <!-- Auto-Download -->
                                <Switch id="chatgpt-automate-auto-download" :model-value="preferences.autoDownload.value" :disabled="!preferences.autoDownload.ready" @update:model-value="preferences.autoDownload.set" />
                            </Field>

                            <div v-if="settingsError" class="grid justify-items-start gap-2">
                                <p class="text-sm text-destructive-foreground" role="alert">{{ settingsError }}</p>
                                <!-- Retry -->
                                <Button type="button" variant="outline" size="sm" @click.passive="preferences.retry">
                                    <span>Retry</span>
                                </Button>
                            </div>

                            <div class="grid gap-2">
                                <!-- Stop -->
                                <Button v-if="automation.state.isProcessing" type="button" variant="destructive" size="default" @click.passive="automation.stop">
                                    <span>Stop</span>
                                    <!-- Stopping Automation -->
                                    <Spinner class="order-first" aria-hidden="true" />
                                </Button>

                                <!-- Start -->
                                <Button v-else type="button" variant="primary" size="default" :disabled="!preferences.autoRestart.ready || !preferences.autoDownload.ready" @click.passive="automation.start">
                                    <span>Start</span>
                                </Button>

                                <p class="text-center text-xs text-foreground-muted" role="status" aria-live="polite">{{ automation.state.status }}</p>
                                <p v-if="automation.state.error" class="text-sm text-destructive-foreground" role="alert">{{ automation.state.error }}</p>
                            </div>
                        </CardContent>
                    </Card>
                </SidepanelSectionContent>
            </SidepanelSection>

            <!-- Separator -->
            <Separator />
        </SidepanelContent>
    </SidepanelMain>
</template>

<style></style>
