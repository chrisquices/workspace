<script setup lang="ts">
import { Info } from "@lucide/vue";
import { reactive } from "vue";
import { Sidebar, SidebarContent, SidebarHeader, SidebarHeaderAction, SidebarHeaderTitle } from "workspace-packages/ui/sidebar";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { transparentSurface } from "workspace-packages/ui/utils";
import ActionCloseDetails from "@/components/Actions/ActionCloseDetails.vue";
import { FileDetails } from "@/components/File";
import type { PreviewItem } from "@/components/Preview/types";
import { useLocalPreference } from "@/lib/local-preferences";

const props = defineProps<{
    selectedFile: PreviewItem
    isTrash: boolean
}>();

const emit = defineEmits<{
    "close": []
    "open-preview": [uid: string]
    "rename": [uid: string]
    "download": [uid: string]
    "delete-file": [uid: string]
}>();

const details = reactive({
    collapsedSections: useLocalPreference("preview.sidebar-details.collapsed-sections"),
});
</script>

<template>
    <!-- Preview details sidebar -->
    <Sidebar size="default" side="right" :class="[transparentSurface, 'overflow-hidden border-l border-border']" collapsible="none" data-preview-keyboard>
        <SidebarHeader class="border-b border-border">
            <SidebarHeaderTitle :icon="Info">

                <!-- File name -->
                <TruncateMiddle optimize>{{ props.selectedFile.name }}</TruncateMiddle>
            </SidebarHeaderTitle>

            <SidebarHeaderAction>

                <!-- Close Details -->
                <ActionCloseDetails
                    ref="actionCloseDetails"
                    key="action-close-details"
                    type="button"
                    variant="ghost"
                    variant-on-hover="ghost"
                    size="icon-sm"
                    title="Close Details"
                    :tooltip="true"
                    @trigger="emit('close')" />
            </SidebarHeaderAction>
        </SidebarHeader>

        <SidebarContent class="px-4 py-4 gap-4 overscroll-y-contain" role="region" aria-label="File Details">
            <FileDetails
                ref="fileDetails"
                key="file-details"
                v-model:collapsed-sections="details.collapsedSections"
                :tags="props.selectedFile.tags ?? []"
                :file="props.selectedFile"
                @open-preview="emit('open-preview', $event)"
                :is-trash="props.isTrash"
                @rename="emit('rename', $event)"
                @download="emit('download', $event)"
                @delete-file="emit('delete-file', $event)" />
        </SidebarContent>
    </Sidebar>
</template>

<style></style>
