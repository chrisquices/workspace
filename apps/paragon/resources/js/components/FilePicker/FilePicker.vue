<script setup lang="ts">
import { useSpaceNavigation } from "@/pages/Spaces/space-navigation";
import { reactive, toRefs, useTemplateRef } from "vue";
import { router } from "@inertiajs/vue3";
import { generateTags, move, saveHash } from "@/actions/App/Http/Controllers/FileController";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { useLocalPreference } from "@/lib/local-preferences";
import { Folder, Layers } from "@lucide/vue";
import { Dialog, DialogContent, DialogTitle } from "workspace-packages/ui/dialog";
import type { ListingFilters, SpaceItem } from "@/types/space";
import { Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";
import FilePickerSidebarNodes from "@/components/FilePicker/FilePickerSidebarNodes.vue";
import FilePickerSidebarDetails from "@/components/FilePicker/FilePickerSidebarDetails.vue";
import EmptySpace from "@/pages/Spaces/partials/EmptySpace.vue";
import EmptyCollection from "@/pages/Spaces/partials/EmptyCollection.vue";
import EmptyFolder from "@/pages/Spaces/partials/EmptyFolder.vue";
import EmptySearch from "@/pages/Spaces/partials/EmptySearch.vue";
import ItemsGrid from "@/pages/Spaces/partials/ItemsGrid.vue";
import SpaceSearch from "@/pages/Spaces/partials/SpaceSearch.vue";
import SpaceStatusBar from "@/pages/Spaces/partials/SpaceStatusBar.vue";

const props = defineProps<{
    items: SpaceItem[]
}>();

const filters = reactive<ListingFilters & { search: string }>({
    search: "",
    sortBy: "created_at",
    sortDirection: "desc",
    types: [],
});

const detailsOpen = useLocalPreference("spaces.sidebar-details.is-open");

function toggleDetails(): void {
    detailsOpen.value = !detailsOpen.value;
}

const filePickerSidebarNodes = useTemplateRef<InstanceType<typeof FilePickerSidebarNodes>>("filePickerSidebarNodes");
const navigationProps = reactive({ ...toRefs(props), isTrash: false });
const space = reactive(useSpaceNavigation(navigationProps, toggleDetails));

const grid = reactive({
    size: useLocalPreference("space.grid-size"),
});

// region --- Grid Moves -----------------------------------------------------------------------------------------------
const gridMove = reactive({
    processing: false,

    canMove(uids: string[], target: string): boolean {
        const destination = space.navigation.destinations.get(target);

        if (gridMove.processing || !destination) {
            return false;
        }

        let ancestor: string | null = destination.folderUid;

        while (ancestor !== null) {
            if (uids.includes(ancestor)) return false;

            ancestor = space.navigation.destinations.get(ancestor)?.parentUid ?? null;
        }
        return true;
    },

    submit(uids: string[], target: string): void {
        const destination = space.navigation.destinations.get(target);

        if (!destination || !gridMove.canMove(uids, target)) {
            return;
        }

        gridMove.processing = true;

        router.patch(move.url(), {
            uids: uids,
            sourceSpaceUid: props.selectedSpace.uid,
            destinationSpaceUid: props.selectedSpace.uid,
            destinationCollectionUid: destination.collectionUid,
            destinationFolderUid: destination.folderUid,
        }, {
            only: ["items", "selectedSpace", "selectedCollection"],
            invalidateCacheTags: ["space"],
            showProgress: false,
            preserveScroll: true,
            preserveState: true,
            onError: toastFirstValidationError,

            onFinish: function () { gridMove.processing = false; },
        });
    },
});

// endregion

function clearSearch(): void {
    if (filters.types.length) {
        filters.types = [];
    } else {
        filters.search = "";
    }
}
</script>

<template>

    <!-- File Picker -->
    <Dialog default-open>
        <DialogContent class="flex h-[90dvh] w-[95vw] flex-col overflow-hidden p-0 sm:max-w-none">
            <DialogTitle class="sr-only">File Picker</DialogTitle>

            <Page
                key="page"
                @pointerover="filePickerSidebarNodes?.prefetch($event)"
                @pointerout="filePickerSidebarNodes?.prefetch($event)"
                @dragstart.prevent>
                <PageAside>
                    <FilePickerSidebarNodes
                        ref="filePickerSidebarNodes"
                        :key="`file-picker-sidebar-nodes-${props.selectedSpace.uid}`"
                        :selected-space="props.selectedSpace"
                        :selected-collection="props.selectedCollection"
                        :selected-folder="props.selectedFolder"
                        @open-folder="space.navigation.openLocation" />
                </PageAside>

                <PageMain :key="props.selectedSpace.uid">
                    <PageSection>
                        <PageSectionHeading>
                            <PageSectionHeadingTitle class="text-sm">
                                <Layers v-if="props.selectedCollection || !props.selectedFolder" class="size-4 text-foreground-muted" />
                                <span v-if="!props.selectedCollection && !props.selectedFolder">No Collection Selected</span>
                                <span v-if="props.selectedCollection" class="truncate" :class="props.selectedFolder ? 'text-foreground-muted' : 'text-foreground'">{{ props.selectedCollection.name }}</span>
                                <span v-if="props.selectedCollection && props.selectedFolder" aria-hidden="true">·</span>
                                <Folder v-if="props.selectedFolder" class="size-4 text-foreground" />
                                <span v-if="props.selectedFolder" class="truncate text-foreground">{{ props.selectedFolder.name }}</span>
                            </PageSectionHeadingTitle>

                            <SpaceSearch
                                ref="spaceSearch"
                                :key="`space-search-${props.selectedFolder?.uid ?? props.selectedCollection?.uid ?? props.selectedSpace.uid}`"
                                class="ms-auto"
                                :search="filters.search"
                                @exit="space.navigation.focusGrid" />
                        </PageSectionHeading>

                        <PageSectionContent ref="pageSectionContent" key="page-section-content" tabindex="-1">
                            <EmptySpace
                                v-if="!props.selectedCollection"
                                ref="emptySpace"
                                key="empty-space"
                                :has-collections="props.selectedSpace.collections.length > 0" />

                            <ItemsGrid
                                v-else-if="props.items.length || space.itemsGrid?.dragging"
                                ref="itemsGrid"
                                key="items-grid"
                                :item-size="grid.size[0]"
                                :items="props.items"
                                :selected-folder="props.selectedFolder"
                                :clipboard="space.clipboard"
                                :processing="gridMove.processing"
                                :can-move="gridMove.canMove"
                                @move="gridMove.submit"
                                :is-trash="false"
                                @generate-tags="router.visit(generateTags($event), { preserveScroll: true, preserveState: true, onError: toastFirstValidationError })"
                                @save-hash="router.visit(saveHash($event), { preserveScroll: true, preserveState: true, onError: toastFirstValidationError })" />

                            <EmptySearch
                                v-else-if="filters.search || filters.types.length"
                                ref="emptySearch"
                                key="empty-search"
                                :is-filtered="filters.types.length > 0"
                                @clear="clearSearch" />

                            <EmptyFolder
                                v-else-if="props.selectedFolder"
                                ref="emptyFolder"
                                key="empty-folder"
                                :can-upload="false" />

                            <EmptyCollection
                                v-else
                                ref="emptyCollection"
                                key="empty-collection"
                                :can-upload="false" />

                            <template #footer>
                                <SpaceStatusBar
                                    ref="spaceStatusBar"
                                    key="space-status-bar-space-bottom-bar"
                                    :types="filters.types"
                                    v-model:grid-size="grid.size"
                                    :item-count="props.items.length"
                                    :sort-by="filters.sortBy"
                                    :sort-direction="filters.sortDirection" />
                            </template>
                        </PageSectionContent>
                    </PageSection>
                </PageMain>

                <Transition
                    enter-active-class="transition-[width,opacity] duration-250 ease-out motion-reduce:transition-none"
                    enter-from-class="w-0! opacity-0"
                    leave-active-class="transition-[width,opacity] duration-200 ease-in motion-reduce:transition-none"
                    leave-to-class="w-0! opacity-0">
                    <PageAside v-if="detailsOpen" class="w-sidebar-width max-w-full overflow-hidden">
                        <FilePickerSidebarDetails
                            ref="filePickerSidebarDetails"
                            :key="`file-picker-sidebar-details-${props.selectedSpace.uid}`"
                            :selected-files="space.cards?.selectedFiles ?? []" />
                    </PageAside>
                </Transition>
            </Page>
        </DialogContent>
    </Dialog>
</template>

<style scoped>
</style>
