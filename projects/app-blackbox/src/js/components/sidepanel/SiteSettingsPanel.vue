<script setup lang="ts">
import SiteSettings from "@components/sidepanel/SiteSettings.vue";
import { useSiteSettings } from "@composables/useSiteSettings";
import { reactive } from "vue";
import { OverflowGroup } from "lib-strata/ui/primitives/overflow-group";
import { Separator } from "lib-strata/ui/primitives/separator";
import { SidepanelContent, SidepanelHeader, SidepanelMain, SidepanelMenu, SidepanelSection, SidepanelSectionContent, SidepanelSectionHeader, SidepanelSectionTitle, SidepanelTitle } from "@components/sidepanel";

// region --- Display settings -----------------------------------------------------------------------------------------
const props = defineProps<{
    site: Parameters<typeof useSiteSettings>[0]
    title: string
}>();

const displaySettings = reactive(useSiteSettings(props.site));

// endregion

// region --- General menu ---------------------------------------------------------------------------------------------
const menu = reactive({
    selected: "general",

    items: [
        {
            value: "general",
            label: "General",
        },
    ],
});
// endregion

</script>

<template>
    <SidepanelMain>
        <SidepanelHeader>
            <SidepanelTitle>{{ title }}</SidepanelTitle>
        </SidepanelHeader>

        <SidepanelMenu :aria-label="title + ' menu'">

            <!-- Site Menu -->
            <OverflowGroup v-model="menu.selected" :items="menu.items" :label="title + ' menu'" :more-label="'More ' + title + ' menu items'" />
        </SidepanelMenu>

        <SidepanelContent>
            <SidepanelSection v-if="menu.selected === 'general'">
                <SidepanelSectionHeader>
                    <SidepanelSectionTitle>Settings</SidepanelSectionTitle>
                </SidepanelSectionHeader>

                <SidepanelSectionContent>
                    <SiteSettings
                        ref="siteSettings"
                        key="site-settings"
                        :rows="displaySettings" />

                    <slot />
                </SidepanelSectionContent>
            </SidepanelSection>

            <!-- Separator -->
            <Separator />
        </SidepanelContent>
    </SidepanelMain>
</template>

<style></style>
