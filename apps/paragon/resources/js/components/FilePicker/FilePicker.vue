<script setup lang="ts">
import { useSpaceNavigation } from "@/pages/Spaces/space-navigation";
import { reactive, toRef, useTemplateRef } from "vue";
import { router, usePage } from "@inertiajs/vue3";
import { generateTags, saveHash } from "@/actions/App/Http/Controllers/FileController";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { useLocalPreference } from "@/lib/local-preferences";
import { Folder, Layers } from "@lucide/vue";
import { Dialog, DialogContent, DialogTitle } from "workspace-packages/ui/dialog";
import type { ListingFilters, SpaceItem, SpaceNavigationProps } from "@/types/space";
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

const filePickerSidebarNodes = useTemplateRef<InstanceType<typeof FilePickerSidebarNodes>>("filePickerSidebarNodes");
const page = usePage<SpaceNavigationProps>();
const navigationProps = reactive({
    items: toRef(props, "items"),
    selectedSpace: toRef(() => page.props.selectedSpace),
    selectedCollection: toRef(() => page.props.selectedCollection),
    selectedFolder: toRef(() => page.props.selectedFolder),
    isTrash: false,
});
const space = reactive(useSpaceNavigation(navigationProps));

const grid = reactive({
    size: useLocalPreference("space.grid-size"),
});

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
                        :key="`file-picker-sidebar-nodes-${navigationProps.selectedSpace.uid}`"
                        :selected-space="navigationProps.selectedSpace"
                        :selected-collection="navigationProps.selectedCollection"
                        :selected-folder="navigationProps.selectedFolder"
                        @open-folder="space.navigation.openLocation" />
                </PageAside>

                <PageMain :key="navigationProps.selectedSpace.uid">
                    <PageSection>
                        <PageSectionHeading>
                            <PageSectionHeadingTitle class="text-sm">
                                <Layers v-if="navigationProps.selectedCollection || !navigationProps.selectedFolder" class="size-4 text-foreground-muted" />
                                <span v-if="!navigationProps.selectedCollection && !navigationProps.selectedFolder">No Collection Selected</span>
                                <span v-if="navigationProps.selectedCollection" class="truncate" :class="navigationProps.selectedFolder ? 'text-foreground-muted' : 'text-foreground'">{{ navigationProps.selectedCollection.name }}</span>
                                <span v-if="navigationProps.selectedCollection && navigationProps.selectedFolder" aria-hidden="true">·</span>
                                <Folder v-if="navigationProps.selectedFolder" class="size-4 text-foreground" />
                                <span v-if="navigationProps.selectedFolder" class="truncate text-foreground">{{ navigationProps.selectedFolder.name }}</span>
                            </PageSectionHeadingTitle>

                            <SpaceSearch
                                ref="spaceSearch"
                                :key="`space-search-${navigationProps.selectedFolder?.uid ?? navigationProps.selectedCollection?.uid ?? navigationProps.selectedSpace.uid}`"
                                class="ms-auto"
                                :search="filters.search"
                                @exit="space.navigation.focusGrid" />
                        </PageSectionHeading>

                        <PageSectionContent ref="pageSectionContent" key="page-section-content" tabindex="-1">
                            <EmptySpace
                                v-if="!navigationProps.selectedCollection"
                                ref="emptySpace"
                                key="empty-space"
                                :has-collections="navigationProps.selectedSpace.collections.length > 0" />

                            <ItemsGrid
                                v-else-if="props.items.length"
                                ref="itemsGrid"
                                key="items-grid"
                                :item-size="grid.size[0]"
                                :items="props.items"
                                :selected-folder="navigationProps.selectedFolder"
                                :clipboard="space.clipboard"
                                :processing="true"
                                :can-move="() => false"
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
                                v-else-if="navigationProps.selectedFolder"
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

                <PageAside class="w-sidebar-width max-w-full overflow-hidden">
                    <FilePickerSidebarDetails
                        ref="filePickerSidebarDetails"
                        :key="`file-picker-sidebar-details-${navigationProps.selectedSpace.uid}`"
                        :selected-files="space.cards?.selectedFiles ?? []" />
                </PageAside>
            </Page>
        </DialogContent>
    </Dialog>
</template>

<style scoped>
</style>
