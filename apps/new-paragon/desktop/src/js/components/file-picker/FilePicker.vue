<script setup lang="ts">
import { ref, toRefs, useTemplateRef, watch } from "vue";
import { useSpaceBrowser } from "@/pages/Spaces/space-browser";
import { collectionIcon } from "@/pages/Spaces/space-settings";
import type { FolderEntry } from "../../../bridge";
import { Spinner } from "@/components/primitives/spinner";
import { Folder } from "@lucide/vue";
import BadgeFileCount from "@/pages/Spaces/partials/BadgeFileCount.vue";
import { BottomBar, BottomBarSideLeft, BottomBarSideRight } from "@/components/blocks/bottom-bar";
import { Dialog, DialogContent, DialogTitle } from "@/components/primitives/dialog";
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
    spaces: FolderEntry[]
}>();

// region --- Picker Focus
const spaceItems = useTemplateRef<InstanceType<typeof SpaceItems>>("spaceItems");
const pageSectionContent = useTemplateRef<InstanceType<typeof PageSectionContent>>("pageSectionContent");

function focusGrid(): void {
    if (!spaceItems.value?.cards.focusRoot()) pageSectionContent.value?.$el.focus();
}
// endregion

// region --- Picker navigation ----------------------------------------------------------------------------------------
const spaceName = ref("");
const browser = useSpaceBrowser(() => props.spaces.find(entry => entry.name === spaceName.value)
    ?? props.spaces[0] ?? { name: "", kind: "space" });
const { selectedSpace, selectedCollection, selectedFolder } = toRefs(browser);

// endregion

// region --- File Filters
const search = ref("");
const fileFilters = useFileFilters(() => {
    const query = search.value.trim().toLowerCase();
    return query ? browser.items.filter(item => item.name.toLowerCase().includes(query)) : browser.items;
});
watch([() => browser.location, () => selectedSpace.value.uid], () => {
    search.value = "";
    fileFilters.types = null;
});

function clearSearch(): void {
    if (fileFilters.isFiltered) {
        fileFilters.types = null;
        return;
    }

    search.value = "";
}
// endregion
</script>

<template>

    <!-- File Picker -->
    <Dialog :open="true">
        <DialogContent class="flex h-[90dvh] max-h-[48rem] w-[95vw] flex-col overflow-hidden p-0 sm:max-w-7xl" :show-close-button="false">
            <DialogTitle class="sr-only">File Picker</DialogTitle>

            <Page v-if="selectedSpace.uid" key="page" @dragstart.prevent>
                <PageAside>
                    <FilePickerSidebar
                        ref="filePickerSidebar"
                        :key="`file-picker-sidebar-${selectedSpace.uid}`"
                        :spaces="props.spaces"
                        :selected-space="selectedSpace"
                        :selected-collection="selectedCollection ?? null"
                        :selected-folder="selectedFolder"
                        @select-space="spaceName = $event"
                        @select="browser.browse">
                    </FilePickerSidebar>
                </PageAside>

                <PageMain :key="selectedSpace.uid">
                    <PageSection>
                        <PageSectionHeading>
                            <PageSectionHeadingTitle class="text-sm">
                                <component :is="collectionIcon(selectedCollection?.icon)" v-if="selectedCollection || !selectedFolder" class="size-4 text-foreground-muted" aria-hidden="true" />
                                <span v-if="!selectedCollection && !selectedFolder">No Collection Selected</span>
                                <span v-if="selectedCollection" class="truncate" :class="selectedFolder ? 'text-foreground-muted' : 'text-foreground'">{{ selectedCollection.name }}</span>
                                <span v-if="selectedCollection && selectedFolder" aria-hidden="true">·</span>
                                <Folder v-if="selectedFolder" class="size-4 text-foreground" />
                                <span v-if="selectedFolder" class="truncate text-foreground">{{ selectedFolder.name }}</span>
                            </PageSectionHeadingTitle>

                            <SpaceSearch
                                :key="`space-search-${selectedFolder?.uid ?? selectedCollection?.uid ?? selectedSpace.uid}`"
                                class="ms-auto"
                                v-model:search="search"
                                @exit="focusGrid" />
                        </PageSectionHeading>

                        <PageSectionContent ref="pageSectionContent" key="page-section-content" tabindex="-1">
                            <Spinner v-if="browser.loading && !browser.items.length" class="m-auto" role="status" aria-label="Loading files" />

                            <p v-else-if="browser.error" class="m-auto text-sm text-foreground-muted" role="alert">{{ browser.error }}</p>

                            <EmptySpace
                                v-else-if="!selectedCollection"
                                ref="emptySpace"
                                key="empty-space"
                                :show-actions="false"
                                :has-collections="selectedSpace.collections.length > 0" />

                            <SpaceItems
                                v-else-if="fileFilters.items.length"
                                ref="spaceItems"
                                key="space-items"
                                mode="grid"
                                :size="7"
                                :items="fileFilters.items"
                                :clipboard="null"
                                :is-trash="false"
                                @open="$event.type === 'folder' && browser.browse($event.uid)" />

                            <EmptySearch
                                v-else-if="search.trim() || fileFilters.isFiltered"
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

                                <!-- Toggle sort direction -->
                                <ActionToggleSortDirection
                                    ref="actionToggleSortDirection"
                                    key="action-toggle-sort-direction"
                                    type="button"
                                    variant="ghost"
                                    variant-on-hover="ghost"
                                    size="xs"
                                    class="rounded-full text-foreground-subtle"
                                    title="Toggle sort direction"
                                    :tooltip="false"
                                    :direction="fileFilters.sortDirection"
                                    @trigger="fileFilters.sortDirection = $event" />

                                <!-- Filter by file type -->
                                <DropdownMenuFileTypes
                                    ref="dropdownMenuFileTypes"
                                    key="dropdown-menu-file-types"
                                    :file-type-groups="browser.fileTypeGroups"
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
