<script setup lang="ts">
import { Settings } from "@lucide/vue";
import { Button } from "lib-strata/ui/primitives/button";
import { Popover, PopoverContent, PopoverTrigger } from "lib-strata/ui/primitives/popover";
import SiteSettings from "@components/sidepanel/SiteSettings.vue";
import type { useSiteSettings } from "@composables/useSiteSettings";

const props = defineProps<{
    rows: ReturnType<typeof useSiteSettings>
}>();
</script>

<template>

    <!-- Settings -->
    <Popover>
        <PopoverTrigger as-child>

            <!-- Settings -->
            <Button type="button" variant="outline" size="default">
                <Settings />
                <span>Settings</span>
            </Button>
        </PopoverTrigger>

        <PopoverContent align="end" aria-label="Display settings">
            <SiteSettings
                ref="siteSettings"
                key="site-settings"
                :rows="props.rows" />
        </PopoverContent>
    </Popover>
</template>

<style></style>
