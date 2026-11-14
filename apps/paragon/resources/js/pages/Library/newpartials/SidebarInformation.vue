<script setup lang="ts">
import { Files, Info, X } from "@lucide/vue";
import { computed, reactive, toRef } from "vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Editable, EditableArea, EditableInput, EditablePreview } from "workspace-packages/ui/editable";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import { FileMetadata } from "workspace-packages/ui/file-metadata";
import { Sidebar, SidebarContent, SidebarHeader } from "workspace-packages/ui/sidebar";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import FileController from "@/actions/App/Http/Controllers/FileController";
import { splitRenameFileName } from "@/lib/file-name";
import { useLocalPreference } from "@/lib/local-preferences";
import { mediaIcons } from "@/lib/media";
import type { LibraryItem } from "@/types/library";

const props = defineProps<{
    items?: LibraryItem[];
    isTrash: boolean;
}>();

const detailsSidebar = reactive({
    isOpen: useLocalPreference("library.details-sidebar-open"),
    isClosing: false,
    uid: null as string | null,

    file: computed(function (): LibraryItem | null {
        return props.items?.find(function (item) {
            return item.uid === detailsSidebar.uid;
        }) ?? null;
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

const renameFileInline = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        uid: "",
        name: "",

        handleSubmit(file: LibraryItem, name: string): void {
            if (this.processing) return;

            if (props.isTrash || name === splitRenameFileName(file).name) {
                return;
            }

            this.uid = file.uid;
            this.name = name;

            this.submit();
        },

        submit(): void {
            this.patch(FileController.update(this.uid).url, {
                invalidateCacheTags: ["library"],
                preserveScroll: true,
                preserveState: true,

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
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
        <div v-if="detailsSidebar.isOpen" id="library-details-sidebar" class="flex min-h-0 w-80 max-w-full shrink-0 overflow-hidden">

            <Sidebar size="default" side="right" class="relative h-auto min-h-0 w-80 max-w-full shrink-0 border-l border-border" collapsible="none">
                <SidebarHeader class="h-auto flex-row items-center justify-between gap-4 px-4 py-4">
                    <Editable v-if="detailsSidebar.file" :key="detailsSidebar.file.uid + detailsSidebar.file.name" class="min-w-0 flex-1" :default-value="splitRenameFileName(detailsSidebar.file).name" activation-mode="focus" :disabled="renameFileInline.processing"
                              :readonly="props.isTrash" @submit="renameFileInline.handleSubmit(detailsSidebar.file, $event ?? '')">
                        <Info class="size-4 shrink-0" />
                        <EditableArea>
                            <EditablePreview as="h1" class="px-0 text-base font-semibold tracking-wide hover:bg-transparent focus-visible:ring-0 focus-visible:border-transparent">
                                <TruncateMiddle optimize>{{ detailsSidebar.file.name }}</TruncateMiddle>
                            </EditablePreview>
                            <EditableInput class="border-transparent bg-transparent bg-none! noise-texture-none solid-surface-none px-0 text-base font-semibold tracking-wide shadow-none focus-visible:ring-0 focus-visible:border-transparent!" :maxlength="255 - splitRenameFileName(detailsSidebar.file).suffix.length" />
                        </EditableArea>
                    </Editable>
                    <div v-else class="flex min-w-0 items-center gap-2">
                        <Info class="size-4 shrink-0" />
                        <h1 class="font-semibold tracking-wide">File Information</h1>
                    </div>

                    <Button type="button" variant="ghost" size="icon-sm" title="Close details" aria-label="Close details" @click.exact="detailsSidebar.toggle()">
                        <X />
                        <span class="sr-only">Close details</span>
                    </Button>
                </SidebarHeader>

                <SidebarContent class="gap-4 p-4 pt-0">
                    <template v-if="detailsSidebar.file">

                        <img
                            v-if="detailsSidebar.file.thumbnailAnimatedUrl || detailsSidebar.file.thumbnailUrl"
                            :src="detailsSidebar.file.thumbnailAnimatedUrl || detailsSidebar.file.thumbnailUrl"
                            :alt="detailsSidebar.file.name"
                            class="aspect-square w-full rounded-lg bg-surface object-contain" />
                        <component :is="mediaIcons[detailsSidebar.file.type]" v-else />

                        <FileMetadata :metadata="detailsSidebar.file.metadata" />
                    </template>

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
