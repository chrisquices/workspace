<script setup lang="ts">
import { Download, Files, Info, Pencil, Scan, Share2, Trash2, X } from "@lucide/vue";
import { computed, reactive, toRef } from "vue";
import { Badge } from "workspace-packages/ui/badge";
import { Button } from "workspace-packages/ui/button";
import { Editable, EditableArea, EditableInput, EditablePreview } from "workspace-packages/ui/editable";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { FileMetadata } from "workspace-packages/ui/file-metadata";
import { Sidebar, SidebarContent, SidebarHeader } from "workspace-packages/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { splitRenameFileName, useRenameFileForm } from "@/lib/files-rename";
import { formatFileSize } from "@/lib/file-size";
import { useLocalPreference } from "@/lib/local-preferences";
import ItemSectionHeading from "@/pages/Spaces/partials/ItemSectionHeading.vue";
import SelectionPreview from "@/pages/Spaces/partials/SelectionPreview.vue";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    items?: SpaceItem[]
    selectedUids: string[]
    isTrash: boolean
}>();

const emit = defineEmits<{
    preview: [uid: string]
    rename: [item: SpaceItem]
    download: [item: SpaceItem]
    "delete-file": [item: SpaceItem]
}>();

const demoTags = [
    "Video",
    "Dance",
    "TikTok Dance",
    "Anima",
    "AI Generated",
    "Aqua",
    "Konosuba",
    "Aqua (Konosuba)",
    "Blue Hair",
    "Long Hair",
    "Blue Eyes",
    "Blue Shirt",
    "Blue Skirt",
    "White Sleeves",
    "Detached Sleeves",
    "White Thighighs",
    "Textured Wall",
    "Gradient Wall",
    "Light Wood Floor",
    "...",
];

const detailsSidebar = reactive({
    isOpen: useLocalPreference("space.details-sidebar-open"),
    isClosing: false,
    uid: null as string | null,

    file: computed(function (): SpaceItem | null {
        return props.items?.find(function (item) {
            return item.uid === detailsSidebar.uid;
        }) ?? null;
    }),

    selectedItems: computed(function (): SpaceItem[] {
        return props.items?.filter(function (item) {
            return props.selectedUids.includes(item.uid);
        }) ?? [];
    }),

    previewItems: computed(function (): SpaceItem[] {
        if (detailsSidebar.selectedItems.length > 1) {
            return detailsSidebar.selectedItems;
        }

        return detailsSidebar.file ? [detailsSidebar.file] : [];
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

const renameFileForm = useRenameFileForm();

const actions = computed(function () {
    const file = detailsSidebar.file;
    if (!file) return [];

    return [
        { label: "Preview", icon: Scan, run: file.type === "folder" ? undefined : () => emit("preview", file.uid) },
        { label: "Rename", icon: Pencil, run: () => emit("rename", file) },
        { label: "Share", icon: Share2, run: undefined },
        { label: "Download", icon: Download, run: props.isTrash ? undefined : () => emit("download", file) },
        { label: props.isTrash ? "Delete Permanently" : "Delete", icon: Trash2, run: () => emit("delete-file", file) },
    ];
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
            <Sidebar size="default" side="right" class="relative h-auto min-h-0 w-80 max-w-full shrink-0 border-l border-border" collapsible="none">
                <SidebarHeader class="h-auto flex-row items-center justify-between gap-4 px-4 py-4">
                    <div v-if="detailsSidebar.selectedItems.length > 1" class="flex min-w-0 flex-1 items-center gap-2 w-full whitespace-nowrap">
                        <Info class="size-4 shrink-0" />
                        <h1 class="font-semibold tracking-wide ">{{ detailsSidebar.selectedItems.length }} items selected</h1>
                    </div>

                    <Editable v-else-if="detailsSidebar.file" :key="detailsSidebar.file.uid + detailsSidebar.file.name" class="min-w-0 flex-1" :default-value="splitRenameFileName(detailsSidebar.file).name" activation-mode="focus" :disabled="renameFileForm.processing"
                              @submit="renameFileForm.handleSubmit(detailsSidebar.file, $event ?? '')">
                        <Info class="size-4 shrink-0" />

                        <EditableArea>
                            <EditablePreview as="h1" class="px-0 text-base font-semibold tracking-wide hover:bg-transparent focus-visible:ring-0 focus-visible:border-transparent">
                                <TruncateMiddle optimize>{{ splitRenameFileName(detailsSidebar.file).name }}</TruncateMiddle>
                            </EditablePreview>

                            <EditableInput class="border-transparent bg-transparent bg-none! noise-texture-none solid-surface-none px-0 text-base font-semibold tracking-wide shadow-none focus-visible:ring-0 focus-visible:border-transparent!" :maxlength="255 - splitRenameFileName(detailsSidebar.file).suffix.length" />
                        </EditableArea>
                    </Editable>

                    <div v-else class="flex min-w-0 items-center gap-2">
                        <Info class="size-4 shrink-0" />
                        <h1 class="font-semibold tracking-wide">File Information</h1>
                    </div>

                    <!-- Close details -->
                    <Button type="button" variant="ghost" size="icon-sm" title="Close details" aria-label="Close details" @click.exact="detailsSidebar.toggle()">
                        <X />
                        <span class="sr-only">Close details</span>
                    </Button>
                </SidebarHeader>

                <SidebarContent class="gap-4 p-4 pt-0">
                    <SelectionPreview v-if="detailsSidebar.previewItems.length" :items="detailsSidebar.previewItems" :show-item-count="false" />

                    <template v-if="detailsSidebar.selectedItems.length > 1">
                        <FileMetadata :metadata="detailsSidebar.selectedMetadata" />
                    </template>

                    <template v-else-if="detailsSidebar.file">
                        <ItemSectionHeading label="Actions" />
                        <div class="grid gap-2">
                            <div class="grid grid-cols-5 gap-2">
                                <!-- File action -->
                                <Tooltip v-for="action in actions" :key="action.label">
                                    <TooltipTrigger as-child>
                                        <Button type="button" variant="secondary" size="sm" class="aria-disabled:cursor-default aria-disabled:opacity-50" :aria-label="action.label" :aria-disabled="!action.run" @click.exact="action.run?.()">
                                            <component :is="action.icon" aria-hidden="true" />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>{{ action.label }}</TooltipContent>
                                </Tooltip>
                            </div>

                            <!-- Open in Paragon Agent -->
                            <Button type="button" variant="secondary" size="sm" disabled>
                                <span>Open in Paragon Agent</span>
                            </Button>
                        </div>

                        <ItemSectionHeading label="Properties" />
                        <FileMetadata :metadata="detailsSidebar.file.metadata" />

                        <ItemSectionHeading label="Tags" />
                        <div class="flex flex-wrap gap-1.5">
                            <!-- Tag -->
                            <Badge v-for="tag in demoTags" :key="tag" as="span" variant="secondary" class="hover:tone-accent">
                                {{ tag }}
                            </Badge>
                        </div>

                        <ItemSectionHeading label="Tools" />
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
