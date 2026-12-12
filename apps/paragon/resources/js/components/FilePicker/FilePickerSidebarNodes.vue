<script setup lang="ts">
import { Link, router } from "@inertiajs/vue3";
import { show as spaceShow } from "@/routes/spaces";
import { Folder, FolderOpen, Layers, LibraryBig } from "@lucide/vue";
import { computed, reactive, shallowRef, watch } from "vue";
import { useTimeoutFn } from "@vueuse/core";
import { Caption } from "workspace-packages/ui/caption";
import { Sidebar, SidebarContent, SidebarHeader, SidebarHeaderTitle } from "workspace-packages/ui/sidebar";
import { transparentSurface } from "workspace-packages/ui/utils";
import { Tree } from "workspace-packages/ui/tree";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { getFolderPath } from "@/lib/paragon";
import type { SelectedSpace, SpaceCollection, SpaceFolder, SpaceFolderNode, SpaceItem } from "@/types/space";

const props = defineProps<{
    selectedSpace: SelectedSpace
    selectedCollection: SpaceCollection | null
    selectedFolder: SpaceItem | null
}>();

const rootFolders = computed(() => props.selectedSpace.collections.flatMap(function (collection) { return (collection.folders); }));
const folderNavigation = reactive({
    expandedNodeUids: [] as string[],

    nodes(folders: SpaceFolder[]): SpaceFolderNode[] {
        return folders.map(function buildNode(folder: SpaceFolder): SpaceFolderNode {
            return {
                id: folder.uid,
                label: folder.name,
                linkProps: {
                    href: folderNavigation.url(folder),
                    preserveState: true,
                    cacheTags: "space",
                    onError: toastFirstValidationError,
                },
                icon: Folder,
                activeIcon: FolderOpen,
                children: folder.children.map(buildNode),
            };
        });
    },

    url(folder: SpaceFolder): string {
        return spaceShow.url(`fo-${folder.uid}`, {
            mergeQuery: props.selectedCollection?.uid === folder.collectionUid ? {} : { search: null },
        });
    },

    open(href?: string): void {
        if (href) router.get(href, {}, { preserveState: true, viewTransition: false, onError: toastFirstValidationError });
    },

    target(target: EventTarget | null): HTMLElement | null {
        return target instanceof Element ? target.closest<HTMLElement>("[data-slot=grid] [data-space-folder]") : null;
    },

    prefetch(event: PointerEvent): void {
        const folder = folderNavigation.target(event.target);

        if (!folder || folder === folderNavigation.target(event.relatedTarget)) {
            return;
        }

        if (event.type === "pointerout") {
            prefetching.timer.stop();

            return;
        }

        if (event.buttons || event.pointerType === "touch") {
            return;
        }

        const uid = folder.dataset.spaceFolder;

        if (uid) prefetching.timer.start(uid);
    },
});

watch(
    function () {
        return props.selectedFolder?.uid ?? null;
    },
    function (uid) {
        if (uid === null) return;

        const expandedNodeUids = new Set(folderNavigation.expandedNodeUids);

        for (const folder of getFolderPath(rootFolders.value, uid)) {
            if (folder.children.length > 0) {
                expandedNodeUids.add(folder.uid);
            }
        }

        folderNavigation.expandedNodeUids = [...expandedNodeUids];
    },
    {
        immediate: true,
    },
);

const prefetching = reactive({
    timer: shallowRef(useTimeoutFn(
        function (uid: string) {
            const folder = getFolderPath(rootFolders.value, uid).at(-1);

            if (folder) {
                router.prefetch(folderNavigation.url(folder), {}, {
                    cacheTags: ["space"],
                });
            }
        },
        75,
        {
            immediate: false,
        },
    )),
});

defineExpose({
    prefetch: folderNavigation.prefetch,
});
</script>

<template>

    <!-- Navigation sidebar -->
    <Sidebar :class="[transparentSurface, 'border-r border-border']" collapsible="none">
        <SidebarHeader>
            <SidebarHeaderTitle :icon="LibraryBig">
                <Link :href="spaceShow.url(`sp-${props.selectedSpace.uid}`)" preserve-state view-transition prefetch cache-tags="space" :on-error="toastFirstValidationError" :title="props.selectedSpace.name">{{ props.selectedSpace.name }}</Link>
            </SidebarHeaderTitle>
        </SidebarHeader>

        <SidebarContent class="gap-2" data-space-folder-tree>
            <section v-for="entry in props.selectedSpace.collections" :key="entry.uid" class="min-w-0">
                <div class="relative flex items-center px-4 gap-1" :data-space-collection="entry.uid">

                    <!-- Collection -->
                    <Caption as-child class="min-w-0 flex-1 py-2 hover:text-foreground">
                        <Link :href="spaceShow.url(`co-${entry.uid}`)" preserve-state view-transition prefetch cache-tags="space" :on-error="toastFirstValidationError">
                            <Layers class="mr-1.5 shrink-0" aria-hidden="true" />
                            <span class="sr-only" aria-hidden="true">Collection</span>
                            <span class="truncate">{{ entry.name }}</span>
                        </Link>
                    </Caption>
                </div>

                <!-- Folder navigation -->
                <Tree
                    class="[--tree-base-indent:calc(var(--spacing)*4)] [&_[data-tree-id]]:relative [&_[data-tree-id]]:rounded-none"
                    v-model:expanded-ids="folderNavigation.expandedNodeUids"
                    :prefetch="true"
                    :nodes="folderNavigation.nodes(entry.folders)"
                    :selected-node-id="props.selectedFolder?.uid"
                    @activate="folderNavigation.open($event.linkProps?.href)"
                    @contextmenu.stop>
                    <template #contextMenu="{ node }">
                      <Folder />
                        <span>{{ node.label }}</span>
                    </template>
                </Tree>
            </section>
        </SidebarContent>
    </Sidebar>
</template>

<style></style>
