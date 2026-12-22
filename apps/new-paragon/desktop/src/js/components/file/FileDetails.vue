<script setup lang="ts">
import { ChevronDown } from "@lucide/vue";
import { reactive, ref, shallowRef, watch } from "vue";
import { useEventListener } from "@vueuse/core";
import type { FileTag } from "../../../bridge";
import { Badge } from "@/components/primitives/badge";
import { Caption } from "@/components/primitives/caption";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/primitives/collapsible";
import { Spinner } from "@/components/primitives/spinner";
import FileActions from "@/components/blocks/file/FileActions.vue";
import FileProperties from "@/components/blocks/file/FileProperties.vue";
import FileSelectionSummary from "@/components/blocks/file/FileSelectionSummary.vue";
import FileTags from "@/components/blocks/file/FileTags.vue";
import { formatFileSize } from "@/lib/file-size";
import { useLocalPreference } from "@/lib/local-preferences";
import type { SpaceItem } from "@/pages/Spaces/space-browser";
import type { SpaceSelectionSummary } from "@/pages/Spaces/space-grid";

const props = defineProps<{
    selectedFile?: SpaceItem
    selectionSummary?: SpaceSelectionSummary
    isTrash: boolean
    preview?: boolean
}>();

const emit = defineEmits<{
    open: [file: SpaceItem]
    openInParagonAgent: [file: SpaceItem]
    rename: [file: SpaceItem]
    download: [file: SpaceItem]
    delete: []
}>();

// region --- Selected file tags
const tags = shallowRef<FileTag[]>([]);
const generatingTags = ref(false);
const tagError = ref("");
const revision = ref(0);
useEventListener(window, "paragon-tags-changed", ({ detail }) => {
    if (detail === props.selectedFile?.recordId) revision.value++;
});
watch([() => props.selectedFile?.recordId, revision], async ([uid], [previous], onCleanup) => {
    if (uid !== previous) {
        tags.value = [];
        generatingTags.value = false;
    }
    tagError.value = "";
    if (!uid) return;
    let stale = false;
    onCleanup(() => { stale = true; });
    try {
        const result = await window.webkit.messageHandlers.fileTags.postMessage({ action: "list", uid });
        if (stale) return;
        tags.value = result.tags;
        generatingTags.value = result.generating;
    } catch (error) {
        if (!stale) tagError.value = error instanceof Error ? error.message : String(error);
    }
}, { immediate: true });
// endregion

// region --- Details sections
const sections = reactive({
    collapsed: useLocalPreference(props.preview ? "preview.sidebar-details.collapsed-sections" : "spaces.sidebar-details.collapsed-sections"),

    setOpen(section: string, open: boolean): void {
        if (open) {
            sections.collapsed = sections.collapsed.filter(function (id) { return (id !== section); });
        } else if (!sections.collapsed.includes(section)) {
            sections.collapsed.push(section);
        }
    },
});
// endregion
</script>

<template>
    <div class="flex flex-col gap-4">

        <!-- Details section -->
        <Collapsible v-for="(label, section) in props.selectedFile ? { actions: 'Actions', properties: 'Properties', tags: `Tags (${tags.length})` } : { selectionSummary: 'Summary' }" :key="section" :open="!sections.collapsed.includes(section)" @update:open="sections.setOpen(section, $event)">
            <CollapsibleTrigger class="group flex h-4 w-full cursor-pointer items-center gap-3 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-ring">

                <!-- Details section -->
                <Caption>
                    <span class="sr-only" aria-hidden="true">Details section</span>
                    <span>{{ label }}</span>
                </Caption>

                <span class="flex-1 border-t border-border-faint" aria-hidden="true" />
                <ChevronDown class="size-4 shrink-0 text-foreground-subtle transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
            </CollapsibleTrigger>

            <CollapsibleContent class="pt-4 motion-reduce:animate-none">
                <FileActions
                    v-if="section === 'actions' && props.selectedFile"
                    ref="fileActions"
                    key="file-actions"
                    :selected-file="props.selectedFile"
                    :is-trash="props.isTrash"
                    :preview="props.preview"
                    @open="emit('open', $event)"
                    @open-in-paragon-agent="emit('openInParagonAgent', $event)"
                    @rename="emit('rename', $event)"
                    @download="emit('download', $event)"
                    @delete="emit('delete')" />

                <FileSelectionSummary
                    v-if="section === 'selectionSummary' && props.selectionSummary"
                    ref="fileSelectionSummary"
                    key="file-selection-summary"
                    :summary="{
                        'Items': props.selectionSummary.count,
                        'Files': props.selectionSummary.files,
                        'Folders': props.selectionSummary.folders,
                        'Total size': formatFileSize(props.selectionSummary.bytes),
                    }" />

                <FileProperties
                    v-if="section === 'properties' && props.selectedFile"
                    ref="fileProperties"
                    key="file-properties"
                    :selected-file="props.selectedFile" />

                <!-- Generating Tags -->
                <!-- Generating tags -->
                <Badge v-if="section === 'tags' && generatingTags" as="span" variant="outline" role="status">
                    <Spinner aria-hidden="true" />
                    <span>Generating Tags</span>
                </Badge>

                <p v-if="section === 'tags' && tagError" class="text-sm" role="alert">{{ tagError }}</p>
                <FileTags
                    v-if="section === 'tags' && props.selectedFile?.recordId && !generatingTags"
                    ref="fileTags"
                    :key="`file-tags-${props.selectedFile.recordId}`"
                    :selected-file="{ uid: props.selectedFile.recordId, tags }" />
            </CollapsibleContent>
        </Collapsible>
    </div>
</template>

<style></style>
