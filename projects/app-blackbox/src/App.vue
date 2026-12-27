<script setup lang="ts">
import type { ActiveTab, TabChange } from "@js/types/tabs";
import { onMounted, onUnmounted, reactive } from "vue";
import { SidepanelContent, SidepanelMain } from "@components/sidepanel";
import SidepanelLayout from "@layouts/SidepanelLayout.vue";
import { resolveSiteFromUrl } from "@services/site-from-url";
import Pornhub from "@pages/Pornhub.vue";
import Youtube from "@pages/Youtube.vue";
import Chatgpt from "@pages/Chatgpt.vue";
import Tiktok from "@pages/Tiktok.vue";
import X from "@pages/X.vue";
import Instagram from "@pages/Instagram.vue";
import Facebook from "@pages/Facebook.vue";
import Whatsapp from "@pages/Whatsapp.vue";
import Higgsfield from "@pages/Higgsfield.vue";

const panel = reactive({
    site: null as string | null,
    tab: null as ActiveTab | null,

    async sync() {
        const [tab] = await chrome.tabs.query({
            active: true,
            currentWindow: true,
        });

        panel.tab = tab ?? null;
        panel.site = resolveSiteFromUrl(tab?.url);
    },

    onUpdate(tabId: number, changeInfo: TabChange, tab: ActiveTab) {
        if (tabId !== panel.tab?.id && !tab.active) return;

        if (!changeInfo.url && changeInfo.status !== "complete") {
            return;
        }

        void panel.sync();
    },
});

onMounted(function () {
    if (typeof chrome === "undefined" || !chrome.tabs) {
        panel.site = "chatgpt";
        return;
    }

    void panel.sync();

    chrome.tabs.onActivated.addListener(panel.sync);
    chrome.tabs.onUpdated.addListener(panel.onUpdate);
});
onUnmounted(function () {
    if (typeof chrome === "undefined" || !chrome.tabs) {
        return;
    }

    chrome.tabs.onActivated.removeListener(panel.sync);
    chrome.tabs.onUpdated.removeListener(panel.onUpdate);
});
</script>

<template>
    <SidepanelLayout ref="sidepanelLayout" key="sidepanel-layout">
        <KeepAlive>
            <Chatgpt
                v-if="panel.site === 'chatgpt'"
                ref="chatgpt"
                key="chatgpt"
                :active-tab="panel.tab" />

            <Tiktok
                v-else-if="panel.site === 'tiktok'"
                ref="tiktok"
                key="tiktok" />

            <X
                v-else-if="panel.site === 'x'"
                ref="x"
                key="x" />

            <Instagram
                v-else-if="panel.site === 'instagram'"
                ref="instagram"
                key="instagram" />

            <Facebook
                v-else-if="panel.site === 'facebook'"
                ref="facebook"
                key="facebook" />

            <Whatsapp
                v-else-if="panel.site === 'whatsapp'"
                ref="whatsapp"
                key="whatsapp" />

            <Pornhub
                v-else-if="panel.site === 'pornhub'"
                ref="pornhub"
                key="pornhub" />

            <Youtube
                v-else-if="panel.site === 'youtube'"
                ref="youtube"
                key="youtube" />

            <Higgsfield
                v-else-if="panel.site === 'higgsfield'"
                ref="higgsfield"
                key="higgsfield" />
        </KeepAlive>

        <SidepanelMain v-if="!panel.site">
            <SidepanelContent class="flex items-center">
                <div class="w-full">
                    <span class="bg-sidebar-accent text-foreground-subtle border-sidebar-border mb-6 grid size-10 place-items-center rounded-lg border text-sm font-semibold" aria-hidden="true">
                        —
                    </span>

                    <p class="text-foreground-muted text-[10px] font-semibold tracking-widest uppercase">No integration</p>
                    <h1 class="mt-1 text-lg font-semibold">No controls for this page</h1>
                    <p class="text-foreground-muted mt-2 max-w-72 text-sm leading-relaxed">
                        Open a supported site to see its settings.
                    </p>
                </div>
            </SidepanelContent>
        </SidepanelMain>
    </SidepanelLayout>
</template>

<style></style>
