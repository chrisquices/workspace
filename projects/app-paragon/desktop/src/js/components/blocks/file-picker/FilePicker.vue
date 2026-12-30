<script setup lang="ts">
import { computed, reactive, useTemplateRef, watch } from "vue";
import { usePage } from "@inertiajs/vue3";
import { index } from "@/actions/App/Http/Controllers/FileController";
import { collectionIcon, getFolderPath } from "@/lib/paragon";
import { Spinner } from "@/components/primitives/spinner";
import { Folder } from "@lucide/vue";
import BadgeFileCount from "@/pages/Spaces/partials/BadgeFileCount.vue";
import { BottomBar, BottomBarSideLeft, BottomBarSideRight } from "@/components/blocks/bottom-bar";
import { Dialog, DialogContent, DialogTitle } from "@/components/primitives/dialog";
import type { Space, SpaceItem, SpaceNavigationProps } from "@/types/space";
import { Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/blocks/page";
import FilePickerSidebar from "@/components/blocks/file-picker/FilePickerSidebar.vue";
import FilePickerSidebarDetails from "@/components/blocks/file-picker/FilePickerSidebarDetails.vue";
import EmptySpace from "@/pages/Spaces/partials/EmptySpace.vue";
import EmptyCollection from "@/pages/Spaces/partials/EmptyCollection.vue";
import EmptyFolder from "@/pages/Spaces/partials/EmptyFolder.vue";
import EmptySearch from "@/pages/Spaces/partials/EmptySearch.vue";
import SpaceItems from "@/pages/Spaces/partials/SpaceItems.vue";
import SpaceSearch from "@/pages/Spaces/partials/SpaceSearch.vue";
import { useFileFilters } from "@/lib/file-filters";
import ActionToggleSortDirection from "@/components/blocks/actions/ActionToggleSortDirection.vue";
import DropdownMenuFileTypes from "@/pages/Spaces/partials/DropdownMenuFileTypes.vue";
import DropdownMenuSortBy from "@/pages/Spaces/partials/DropdownMenuSortBy.vue";

const props = defineProps<{
    spaces: Space[]
}>();

const spaceItems = useTemplateRef<InstanceType<typeof SpaceItems>>("spaceItems");
const spaceSearch = useTemplateRef<InstanceType<typeof SpaceSearch>>("spaceSearch");
const pageSectionContent = useTemplateRef<InstanceType<typeof PageSectionContent>>("pageSectionContent");

// region --- Picker navigation ----------------------------------------------------------------------------------------
const page = usePage<Partial<SpaceNavigationProps>>();
const navigation = reactive({
    spaceUid: page.props.selectedSpace?.uid ?? props.spaces[0]?.uid,
    collectionUid: page.props.selectedCollection?.uid,
    folderUid: page.props.selectedFolder?.uid,

    selectSpace(uid: string): void {
        if (uid === navigation.spaceUid) return;

        navigation.spaceUid = uid;

        navigation.select();
    },

    select(collectionUid?: string, folderUid?: string): void {
        navigation.collectionUid = collectionUid;
        navigation.folderUid = folderUid;
    },
});

const selectedSpace = computed(() => props.spaces.find(function (space) { return (space.uid === navigation.spaceUid); }) ?? props.spaces[0]);
const selectedCollection = computed(() => selectedSpace.value?.collections.find(function (collection) { return (collection.uid === navigation.collectionUid); }));
const selectedFolder = computed(() => getFolderPath(selectedCollection.value?.folders ?? [], navigation.folderUid ?? null).at(-1) ?? null);

function focusGrid(): void {
    if (!spaceItems.value?.cards.focusRoot()) {
        pageSectionContent.value?.$el.focus();
    }
}

// endregion

// region --- Files ----------------------------------------------------------------------------------------------------
const files = reactive({
    items: [] as SpaceItem[],
    search: "",
    loading: false,
    failed: false,
});

const filesUrl = computed(() => {
    if (!selectedSpace.value || !selectedCollection.value) {
        return null;
    }

    return index.url({
        query: {
            spaceUid: selectedSpace.value.uid,
            collectionUid: selectedCollection.value.uid,
            parentUid: selectedFolder.value?.uid,
        },
    });
});

watch(
    filesUrl,
    async function (url, _, onCleanup) {
        files.items = [];
        files.search = "";
        files.failed = false;
        files.loading = !!url;
        if (!url) return;

        const controller = new AbortController();
        const signal = controller.signal;

        onCleanup(function () { return (controller.abort()); });

        try {
            const response = await fetch(url, {
                headers: {
                    Accept: "application/json",
                },
                signal: signal,
            });

            if (!response.ok) {
                throw new Error("Could not load files.");
            }

            const data = await response.json() as { files: SpaceItem[] };

            if (!signal.aborted) files.items = data.files;
        } catch {
            if (!signal.aborted) files.failed = true;
        } finally {
            if (!signal.aborted) files.loading = false;
        }
    },
    {
        immediate: true,
    },
);

// endregion

// region --- File filters ---------------------------------------------------------------------------------------------
const fileFilters = useFileFilters(function () {
    const query = files.search
        .trim()
        .toLowerCase();

    return query
        ? files.items.filter(function (item) {
                return (item.name
                    .toLowerCase()
                    .includes(query));
            })
        : files.items;
});

function clearSearch(): void {
    if (fileFilters.isFiltered) {
        fileFilters.types = null;
        return;
    }

    spaceSearch.value?.clear();
}
// endregion

</script>

<template>

    <!-- File Picker -->
    <Dialog
        :open="true">
        <DialogContent class="flex h-[90dvh] max-h-[48rem] w-[95vw] flex-col overflow-hidden p-0 sm:max-w-7xl" :show-close-button="false">
            <DialogTitle class="sr-only">File Picker</DialogTitle>
            <Page v-if="selectedSpace" key="page" @dragstart.prevent>
                <PageAside>
                    <FilePickerSidebar
                        ref="filePickerSidebar"
                        :key="`file-picker-sidebar-${selectedSpace.uid}`"
                        :spaces="props.spaces"
                        :selected-space="selectedSpace"
                        :selected-collection="selectedCollection ?? null"
                        :selected-folder="selectedFolder"
                        @select-space="navigation.selectSpace"
                        @select="navigation.select" />
                </PageAside>

                <PageMain :key="selectedSpace.uid">
                    <PageSection>
                        <PageSectionHeading>
                            <PageSectionHeadingTitle class="text-sm">
                                <component v-if="selectedCollection || !selectedFolder" :is="collectionIcon(selectedCollection?.icon)" class="size-4 text-foreground-muted" aria-hidden="true" />
                                <span v-if="!selectedCollection && !selectedFolder">No Collection Selected</span>
                                <span v-if="selectedCollection" class="truncate" :class="selectedFolder ? 'text-foreground-muted' : 'text-foreground'">{{ selectedCollection.name }}</span>
                                <span v-if="selectedCollection && selectedFolder" aria-hidden="true">·</span>
                                <Folder v-if="selectedFolder" class="size-4 text-foreground" />
                                <span v-if="selectedFolder" class="truncate text-foreground">{{ selectedFolder.name }}</span>
                            </PageSectionHeadingTitle>

                            <SpaceSearch
                                ref="spaceSearch"
                                :key="`space-search-${selectedFolder?.uid ?? selectedCollection?.uid ?? selectedSpace.uid}`"
                                class="ms-auto"
                                v-model:search="files.search"
                                :local="true"
                                @exit="focusGrid" />
                        </PageSectionHeading>

                        <PageSectionContent ref="pageSectionContent" key="page-section-content" tabindex="-1">
                            <EmptySpace
                                v-if="!selectedCollection"
                                ref="emptySpace"
                                key="empty-space"
                                :show-actions="false"
                                :has-collections="selectedSpace.collections.length > 0" />

                            <Spinner v-else-if="files.loading" class="m-auto" role="status" aria-label="Loading files" />
                            <p v-else-if="files.failed" class="m-auto text-sm text-foreground-muted" role="alert">Could not load files.</p>
                            <SpaceItems
                                v-else-if="fileFilters.items.length"
                                ref="spaceItems"
                                key="space-items"
                                :size="7"
                                mode="grid"
                                :items="fileFilters.items"
                                :clipboard="null"
                                :is-trash="false" />

                            <EmptySearch
                                v-else-if="files.search.trim() || fileFilters.isFiltered"
                                ref="emptySearch"
                                key="empty-search"
                                :is-filtered="fileFilters.isFiltered"
                                @clear="clearSearch" />

                            <EmptyFolder
                                v-else-if="selectedFolder"
                                ref="emptyFolder"
                                key="empty-folder"
                                :show-actions="false"
                                :can-upload="false" />

                            <EmptyCollection
                                v-else
                                ref="emptyCollection"
                                key="empty-collection"
                                :icon="selectedCollection.icon"
                                :show-actions="false"
                                :can-upload="false" />
                        </PageSectionContent>

                        <BottomBar ref="bottomBar" key="bottom-bar">
                            <BottomBarSideLeft
                                ref="bottomBarSideLeft"
                                key="bottom-bar-side-left"
                                class="scrollbar-none overflow-x-auto py-1">

                                <!-- Sort by -->
                                <DropdownMenuSortBy
                                    ref="dropdownMenuSortBy"
                                    key="dropdown-menu-sort-by"
                                    v-model:sort-by="fileFilters.sortBy"
                                    :options="fileFilters.sortOptions" />

                                <!-- Toggle Sort Direction -->
                                <ActionToggleSortDirection
                                    ref="actionToggleSortDirection"
                                    key="action-toggle-sort-direction"
                                    type="button"
                                    variant="ghost"
                                    variant-on-hover="ghost"
                                    size="xs"
                                    :direction="fileFilters.sortDirection"
                                    class="rounded-full text-foreground-subtle"
                                    :tooltip="false"
                                    title="Toggle Sort Direction"
                                    @trigger="fileFilters.sortDirection = $event" />

                                <!-- Filter by file type -->
                                <DropdownMenuFileTypes
                                    ref="dropdownMenuFileTypes"
                                    key="dropdown-menu-file-types"
                                    v-model:types="fileFilters.types" />
                            </BottomBarSideLeft>

                            <BottomBarSideRight ref="bottomBarSideRight" key="bottom-bar-side-right">

                                <!-- Item count -->
                                <BadgeFileCount
                                    ref="badgeFileCount"
                                    key="badge-file-count"
                                    :count="fileFilters.items.length" />
                            </BottomBarSideRight>
                        </BottomBar>
                    </PageSection>
                </PageMain>

                <PageAside class="max-w-full overflow-hidden">
                    <FilePickerSidebarDetails
                        ref="filePickerSidebarDetails"
                        :key="`file-picker-sidebar-details-${selectedSpace.uid}`"
                        :selected-files="spaceItems?.cards.selectedFiles ?? []" />
                </PageAside>
            </Page>
        </DialogContent>
    </Dialog>
</template>

<style scoped>
</style>
