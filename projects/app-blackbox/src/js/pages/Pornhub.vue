<script setup lang="ts">
import { reactive } from "vue";
import { Button } from "lib-strata/ui/primitives/button";
import { toast } from "vue-sonner";
import SiteSettingsPanel from "@components/sidepanel/SiteSettingsPanel.vue";
import { KEY_PORNHUB_VIEWED_RESET } from "@/config/storage-keys";
import { settingsRepository } from "@repositories/settings-repository";

// region --- Viewed history -------------------------------------------------------------------------------------------
const history = reactive({
    clearing: false,

    async clear() {
        if (history.clearing) return;

        history.clearing = true;
        try {
            await settingsRepository.update(KEY_PORNHUB_VIEWED_RESET, crypto.randomUUID());
            toast.success("Viewed video history cleared.");
        } catch {
            toast.error("Could not clear viewed videos. Try again.");
        } finally {
            history.clearing = false;
        }
    },
});
// endregion

</script>

<template>
    <SiteSettingsPanel
        ref="siteSettingsPanel"
        key="site-settings-panel"
        site="pornhub"
        title="Pornhub">

        <!-- Clear Viewed Videos -->
        <Button type="button" variant="outline" size="default" :disabled="history.clearing" @click.passive="history.clear">
            <span>Clear Viewed Videos</span>
        </Button>
    </SiteSettingsPanel>
</template>

<style></style>
