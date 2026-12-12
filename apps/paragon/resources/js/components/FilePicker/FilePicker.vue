<script setup lang="ts">
import { reactive, useTemplateRef } from "vue";
import { router, usePage } from "@inertiajs/vue3";
import { generateTags, saveHash } from "@/actions/App/Http/Controllers/FileController";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { useLocalPreference } from "@/lib/local-preferences";
import { useParagonClipboard } from "@/lib/paragon";
import { Folder, Layers, Files } from "@lucide/vue";
import { Badge } from "workspace-packages/ui/badge";
import { Slider } from "workspace-packages/ui/slider";
import { BottomBar, BottomBarSideLeft, BottomBarSideRight } from "@/components/BottomBar";
import { Dialog, DialogContent, DialogTitle } from "workspace-packages/ui/dialog";
import type { Space, SpaceNavigationProps } from "@/types/space";
import { Page, PageAside, PageMain, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from "@/components/Page";
import FilePickerSidebarNodes from "@/components/FilePicker/FilePickerSidebarNodes.vue";
import FilePickerSidebarDetails from "@/components/FilePicker/FilePickerSidebarDetails.vue";
import EmptySpace from "@/pages/Spaces/partials/EmptySpace.vue";
import EmptyCollection from "@/pages/Spaces/partials/EmptyCollection.vue";
import EmptyFolder from "@/pages/Spaces/partials/EmptyFolder.vue";
import EmptySearch from "@/pages/Spaces/partials/EmptySearch.vue";
import ItemsGrid from "@/pages/Spaces/partials/ItemsGrid.vue";
import SpaceSearch from "@/pages/Spaces/partials/SpaceSearch.vue";
import { useFileFilters } from "@/lib/file-filters";
import ActionToggleSortDirection from "@/components/Actions/ActionToggleSortDirection.vue";
import DropdownMenuFileTypes from "@/pages/Spaces/partials/DropdownMenuFileTypes.vue";
import DropdownMenuSortBy from "@/pages/Spaces/partials/DropdownMenuSortBy.vue";

defineProps<{
    spaces: Space[]
}>();

const filePickerSidebarNodes = useTemplateRef<InstanceType<typeof FilePickerSidebarNodes>>("filePickerSidebarNodes");
const itemsGrid = useTemplateRef<InstanceType<typeof ItemsGrid>>("itemsGrid");
const spaceSearch = useTemplateRef<InstanceType<typeof SpaceSearch>>("spaceSearch");
const pageSectionContent = useTemplateRef<InstanceType<typeof PageSectionContent>>("pageSectionContent");
const page = usePage<Pick<SpaceNavigationProps, "selectedSpace" | "selectedCollection" | "selectedFolder" | "items"> & {
    filters: { search: string }
}>();
const clipboard = useParagonClipboard();

function focusGrid(): void {
    if (!itemsGrid.value?.cards.focusRoot()) pageSectionContent.value?.$el.focus();
}

const fileFilters = useFileFilters(() => page.props.items);

const grid = reactive({
    size: useLocalPreference("space.grid-size"),
});

function clearSearch(): void {
    if (fileFilters.types.length) {
        fileFilters.types = [];
        return;
    }

    spaceSearch.value?.clear();
}
</script>

<template>

    <!-- File Picker -->
    <Dialog :open="true">
        <DialogContent class="flex h-[90dvh] max-h-[48rem] w-[95vw] flex-col overflow-hidden p-0 sm:max-w-7xl">
            <DialogTitle class="sr-only">File Picker</DialogTitle>

            <Page
                key="page"
                @pointerover="filePickerSidebarNodes?.prefetch($event)"
                @pointerout="filePickerSidebarNodes?.prefetch($event)"
                @dragstart.prevent>
                <PageAside>
                    <FilePickerSidebarNodes
                        ref="filePickerSidebarNodes"
                        :key="`file-picker-sidebar-nodes-${page.props.selectedSpace.uid}`"
                        :selected-space="page.props.selectedSpace"
                        :selected-collection="page.props.selectedCollection"
                        :selected-folder="page.props.selectedFolder" />
                </PageAside>

                <PageMain :key="page.props.selectedSpace.uid">
                    <PageSection>
                        <PageSectionHeading>
                            <PageSectionHeadingTitle class="text-sm">
                                <Layers v-if="page.props.selectedCollection || !page.props.selectedFolder" class="size-4 text-foreground-muted" />
                                <span v-if="!page.props.selectedCollection && !page.props.selectedFolder">No Collection Selected</span>
                                <span v-if="page.props.selectedCollection" class="truncate" :class="page.props.selectedFolder ? 'text-foreground-muted' : 'text-foreground'">{{ page.props.selectedCollection.name }}</span>
                                <span v-if="page.props.selectedCollection && page.props.selectedFolder" aria-hidden="true">·</span>
                                <Folder v-if="page.props.selectedFolder" class="size-4 text-foreground" />
                                <span v-if="page.props.selectedFolder" class="truncate text-foreground">{{ page.props.selectedFolder.name }}</span>
                            </PageSectionHeadingTitle>

                            <SpaceSearch
                                ref="spaceSearch"
                                :key="`space-search-${page.props.selectedFolder?.uid ?? page.props.selectedCollection?.uid ?? page.props.selectedSpace.uid}`"
                                class="ms-auto"
                                :search="page.props.filters.search"
                                @exit="focusGrid" />
                        </PageSectionHeading>

                        <PageSectionContent ref="pageSectionContent" key="page-section-content" tabindex="-1">
                            <EmptySpace
                                v-if="!page.props.selectedCollection"
                                ref="emptySpace"
                                key="empty-space"
                                :has-collections="page.props.selectedSpace.collections.length > 0" />

                            <ItemsGrid
                                v-else-if="fileFilters.items.length"
                                ref="itemsGrid"
                                key="items-grid"
                                :item-size="grid.size[0]"
                                :items="fileFilters.items"
                                :selected-folder="page.props.selectedFolder"
                                :clipboard="clipboard"
                                :processing="true"
                                :can-move="() => false"
                                :is-trash="false"
                                @generate-tags="router.visit(generateTags($event), { preserveScroll: true, preserveState: true, onError: toastFirstValidationError })"
                                @save-hash="router.visit(saveHash($event), { preserveScroll: true, preserveState: true, onError: toastFirstValidationError })" />

                            <EmptySearch
                                v-else-if="page.props.filters.search || fileFilters.types.length"
                                ref="emptySearch"
                                key="empty-search"
                                :is-filtered="fileFilters.types.length > 0"
                                @clear="clearSearch" />

                            <EmptyFolder
                                v-else-if="page.props.selectedFolder"
                                ref="emptyFolder"
                                key="empty-folder"
                                :can-upload="false" />

                            <EmptyCollection
                                v-else
                                ref="emptyCollection"
                                key="empty-collection"
                                :can-upload="false" />
                        </PageSectionContent>

                        <BottomBar ref="bottomBar" key="bottom-bar">
                            <BottomBarSideLeft
                                ref="bottomBarSideLeft"
                                key="bottom-bar-side-left"
                                class="scrollbar-none overflow-x-auto py-1">

                                <!-- Item count -->
                                <Badge as="span" variant="outline">
                                    <Files aria-hidden="true" />
                                    <span>{{ fileFilters.items.length }} {{ fileFilters.items.length === 1 ? 'item' : 'items' }}</span>
                                </Badge>

                                <!-- Filter by file type -->
                                <DropdownMenuFileTypes
                                    ref="dropdownMenuFileTypes"
                                    key="dropdown-menu-file-types"
                                    v-model:types="fileFilters.types" />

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
                            </BottomBarSideLeft>

                            <BottomBarSideRight ref="bottomBarSideRight" key="bottom-bar-side-right">

                                <!-- Grid item size -->
                                <Slider
                                    size="sm"
                                    class="w-28"
                                    :model-value="grid.size"
                                    :thumb-attrs="{ 'aria-label': 'Grid item size' }"
                                    :min="8"
                                    :max="20"
                                    :step="1"
                                    @update:model-value="grid.size = $event ?? grid.size" />
                            </BottomBarSideRight>
                        </BottomBar>
                    </PageSection>
                </PageMain>

                <PageAside class="w-sidebar-width max-w-full overflow-hidden">
                    <FilePickerSidebarDetails
                        ref="filePickerSidebarDetails"
                        :key="`file-picker-sidebar-details-${page.props.selectedSpace.uid}`"
                        :selected-files="itemsGrid?.cards.selectedFiles ?? []" />
                </PageAside>
            </Page>
        </DialogContent>
    </Dialog>
</template>

<style scoped>
</style>
