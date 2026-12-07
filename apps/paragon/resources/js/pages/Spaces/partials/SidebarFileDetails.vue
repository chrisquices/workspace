<script setup lang="ts">
import { Files, Info, X } from "@lucide/vue";
import { computed, reactive, toRef } from "vue";
import { Button } from "workspace-packages/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { Grid, GridItem, GridItemContent, GridItemOverlay } from "workspace-packages/ui/grid";
import { KeyValueList } from "workspace-packages/ui/key-value-list";
import { Sidebar, SidebarContent, SidebarHeader } from "workspace-packages/ui/sidebar";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { FileDetails, FilePreview, FileSelectionPreview } from "@/components/File";
import { formatFileSize } from "@/lib/file-size";
import { useLocalPreference } from "@/lib/local-preferences";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    items?: SpaceItem[]
    selectedUids: string[]
    isTrash: boolean
    tags: readonly string[]
}>();

const emit = defineEmits<{
    "open-file-viewer": [uid: string]
    "rename": [item: SpaceItem]
    "download": [item: SpaceItem]
    "delete-file": [item: SpaceItem]
}>();

const itemsByUid = computed(function () {
    return new Map((props.items ?? []).map(function (item) {
        return [item.uid, item] as const;
    }));
});
const detailsSidebar = reactive({
    isOpen: useLocalPreference("spaces.sidebar-details.is-open"),
    collapsedSections: useLocalPreference("spaces.sidebar-details.collapsed-sections"),
    isClosing: false,
    uid: null as string | null,

    file: computed(function (): SpaceItem | null {
        const uid = detailsSidebar.uid;

        return uid === null ? null : itemsByUid.value.get(uid) ?? null;
    }),

    fileTitle: computed(function (): string {
        const file = detailsSidebar.file;

        if (!file || file.type === "folder") {
            return file?.name ?? "";
        }

        const extensionStart = file.name.lastIndexOf(".");

        return extensionStart === -1 ? file.name : file.name.slice(0, extensionStart);
    }),

    selectedItems: computed(function (): SpaceItem[] {
        return props.selectedUids.flatMap(function (uid) {
            const item = itemsByUid.value.get(uid);

            return item ? [item] : [];
        });
    }),

    selectedMetadata: computed(function (): Record<string, string | number> {
        const files = detailsSidebar.selectedItems.filter(function (item) {
            return item.type !== "folder";
        });
        const size = detailsSidebar.selectedItems.reduce(
            function (total, item) {
                return total + item.size;
            },
            0,
        );

        return {
            "Items": detailsSidebar.selectedItems.length,
            "Files": files.length,
            "Folders": detailsSidebar.selectedItems.length - files.length,
            "Total size": formatFileSize(size),
        };
    }),

    toggle(): void {
        detailsSidebar.isClosing = detailsSidebar.isOpen;
        detailsSidebar.isOpen = !detailsSidebar.isOpen;
    },

    finishClosing(): void {
        detailsSidebar.isClosing = false;
    },

    focus(uid: string | null): void {
        detailsSidebar.uid = uid;
    },
});

defineExpose({
    toggle: detailsSidebar.toggle,
    focus: detailsSidebar.focus,
    isOpen: toRef(detailsSidebar, "isOpen"),
    isClosing: toRef(detailsSidebar, "isClosing"),
    uid: toRef(detailsSidebar, "uid"),
});
</script>

<template>
    <Transition
        enter-active-class="transition-[width,opacity] duration-250 ease-out motion-reduce:transition-none"
        enter-from-class="w-0! opacity-0"
        enter-to-class="w-80 opacity-100"
        leave-active-class="transition-[width,opacity] duration-200 ease-in motion-reduce:transition-none"
        leave-from-class="w-80 opacity-100"
        leave-to-class="w-0! opacity-0"
        @after-leave="detailsSidebar.finishClosing()">
        <div v-if="detailsSidebar.isOpen" id="space-details-sidebar" class="flex min-h-0 w-80 max-w-full shrink-0 overflow-hidden">

            <!-- Navigation sidebar -->
            <Sidebar size="default" side="right" class="relative bg-sidebar solid-surface-none noise-texture-none h-auto min-h-0 w-80 max-w-full shrink-0 border-l border-border" collapsible="none">
                <SidebarHeader class="h-auto flex-row items-center justify-between gap-4 px-4 py-4 border-b border-border">
                    <div v-if="detailsSidebar.selectedItems.length > 1" class="flex min-w-0 flex-1 items-center gap-2 w-full whitespace-nowrap">
                        <Info />
                        <h1>{{ detailsSidebar.selectedItems.length }} items selected</h1>
                    </div>

                    <div v-else-if="detailsSidebar.file" class="flex min-w-0 flex-1 items-center gap-2">
                        <Info />
                        <h1 class="min-w-0 flex-1 text-base font-semibold tracking-wide">

                            <!-- File name -->
                            <TruncateMiddle optimize>{{ detailsSidebar.fileTitle }}</TruncateMiddle>
                        </h1>
                    </div>

                    <div v-else class="flex min-w-0 items-center gap-2">
                        <Info />
                        <h1>Details</h1>
                    </div>

                    <!-- Close File Details -->
                    <Button type="button" variant="ghost" size="icon-sm" title="Close File Details" aria-label="Close File Details" @click.exact="detailsSidebar.toggle()">
                        <X />
                        <span class="sr-only">Close File Details</span>
                    </Button>
                </SidebarHeader>

                <SidebarContent class="gap-4 p-4 pt-0">
                    <template v-if="detailsSidebar.selectedItems.length > 1">
                        <FileSelectionPreview :items="detailsSidebar.selectedItems" :show-item-count="false" />

                        <!-- File properties -->
                        <KeyValueList :entries="detailsSidebar.selectedMetadata" />
                    </template>

                    <template v-else-if="detailsSidebar.file">

                        <!-- File preview -->
                        <Grid>
                            <GridItem
                                class="pointer-events-none">

                                <!-- File preview -->
                                <GridItemContent>
                                    <FilePreview animated :item="detailsSidebar.file" />
                                </GridItemContent>

                                <!-- Etched surface -->
                                <GridItemOverlay class="etched-surface pointer-events-none rounded-lg" />
                            </GridItem>
                        </Grid>

                        <FileDetails
                            v-model:collapsed-sections="detailsSidebar.collapsedSections"
                            :tags="detailsSidebar.file.tags ?? props.tags"
                            :file="detailsSidebar.file"
                            @open-file-viewer="emit('open-file-viewer', $event)"
                            :is-trash="props.isTrash"
                            @rename="emit('rename', detailsSidebar.file)"
                            @download="emit('download', detailsSidebar.file)"
                            @delete-file="emit('delete-file', detailsSidebar.file)" />
                    </template>

                    <!-- No file selected -->
                    <Empty v-else class="p-4 md:p-4">
                        <EmptyHeader>
                            <EmptyMedia>
                                <Files class="size-10" />
                            </EmptyMedia>

                            <EmptyTitle>No file selected</EmptyTitle>
                            <EmptyDescription>Select a file to view its details.</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                </SidebarContent>
            </Sidebar>
        </div>
    </Transition>
</template>

<style></style>
