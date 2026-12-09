<script setup lang="ts">
import { computed, reactive, shallowRef, watch } from "vue";
import { toast } from "workspace-packages/ui/toast";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { useDroppable } from "workspace-packages/ui-engines/droppable/vue";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import FileController from "@/actions/App/Http/Controllers/FileController";
import { FileSelectionPreview } from "@/components/File";
import type { SpaceCollection, SpaceDropTarget, SpaceDragPoint, SpaceFolder, SpaceItem } from "@/types/space";

const props = defineProps<{
    spaceUid: string
    collection: SpaceCollection | null
    collections: SpaceCollection[]
    element: HTMLElement | null
    items: SpaceItem[]
    folders: SpaceFolder[]
    selectedFolder: SpaceItem | null
    selectedUids: string[]
    isTrash: boolean
}>();

const emit = defineEmits<{
    "open-folder": [uid: string]
    "open-collection": [uid: string]
}>();

const moveFilesForm = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        uids: [] as string[],
        sourceSpaceUid: props.spaceUid,
        destinationSpaceUid: props.spaceUid,
        destinationCollectionUid: "",
        destinationFolderUid: null as string | null,

        handleSubmit(uids: string[], targetUid: string): void {
            if (this.processing) return;
            if (!moveFiles.canDrop(uids, targetUid)) return;

            const destination = moveFiles.target(targetUid);

            if (!destination) return;

            this.uids = uids.slice();
            this.sourceSpaceUid = props.spaceUid;
            this.destinationSpaceUid = props.spaceUid;
            this.destinationCollectionUid = destination.collectionUid;
            this.destinationFolderUid = destination.folderUid;

            this.submit();
        },

        submit(): void {
            this.patch(FileController.move().url, {
                invalidateCacheTags: ["space"],
                only: ["items", "folders", "collections", "selectedCollection"],
                showProgress: false,
                preserveState: true,
                preserveScroll: true,

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});
const moveFiles = reactive({
    sourceTarget: "",
    containsFiles: false,

    target(uid: string): SpaceDropTarget | null {
        if (uid.startsWith("collection:")) {
            const collectionUid = uid.slice("collection:".length);

            return props.collections.some(function (collection) { return collection.uid === collectionUid; })
                ? {
                        collectionUid: collectionUid,
                        folderUid: null,
                    }
                : null;
        }

        function find(folders: SpaceFolder[]): SpaceFolder | undefined {
            for (const folder of folders) {
                if (folder.uid === uid) return folder;

                const child = find(folder.children);

                if (child) return child;
            }
        }

        const folder = find(props.folders);

        return folder ? { collectionUid: folder.collectionUid, folderUid: folder.uid } : null;
    },

    getPayload(event: PointerEvent): string[] | null {
        if ((!props.isTrash && !props.collection) || moveFilesForm.processing || event.button !== 0 || !event.isPrimary) {
            return null;
        }

        if (!(event.target instanceof Element) || event.target.closest("input, button, a, [role=\"checkbox\"], [role=\"slider\"]")) {
            return null;
        }

        const uid = event.target.closest<HTMLElement>("[data-space-file]")?.dataset.spaceFile;

        if (!uid) return null;

        moveFiles.sourceTarget = props.isTrash ? "" : props.selectedFolder?.uid ?? `collection:${props.collection?.uid}`;
        const uids = props.selectedUids.includes(uid) ? [...props.selectedUids] : [uid];

        moveFiles.containsFiles = props.items.some(function (item) { return uids.includes(item.uid) && item.type !== "folder"; });
        return uids;
    },

    canDrop(uids: string[], targetUid: string): boolean {
        if (moveFilesForm.processing || targetUid === moveFiles.sourceTarget || uids.includes(targetUid)) {
            return false;
        }

        const destination = moveFiles.target(targetUid);

        if (!destination || (destination.folderUid === null && (props.isTrash || moveFiles.containsFiles))) {
            return false;
        }

        function containsTarget(folder: SpaceFolder): boolean {
            if (uids.includes(folder.uid) && folder.children.some(containsDestination)) {
                return true;
            }

            return folder.children.some(containsTarget);
        }

        function containsDestination(folder: SpaceFolder): boolean {
            return folder.uid === targetUid || folder.children.some(containsDestination);
        }

        return !props.folders.some(containsTarget);
    },
});

const dragAndDrop = reactive({
    bindings: shallowRef(useDroppable<string[], string>({
        element: computed(function () { return props.element; }),
        config: {
            getPayload: moveFiles.getPayload,
            canDrop: moveFiles.canDrop,
            drag: {
                suppressClick: true,
                autoScroll: true,
            },
            events: {
                onDrop: function (uids, targetUid) {
                    moveFilesForm.handleSubmit(uids, targetUid);
                },

                onError: function (error) {
                    toast.error(error.message);
                },
            },
        },
    })),
});

watch(
    [dragAndDrop.bindings.engine, function () { return props.isTrash; }],
    function ([engine, isTrash], _previous, onCleanup) {
        if (!engine) return;

        const unbind = engine.bindTargets({
            selector: isTrash
                ? "[data-space-folder-tree] [data-tree-id]"
                : "[data-space-folder], [data-space-collection], [data-space-folder-tree] [data-tree-id]",
            attributes: ["data-space-folder", "data-space-collection", "data-tree-id"],
            activeAttribute: "data-drop-active",

            getData: function (element) {
                return element.dataset.spaceCollection ? `collection:${element.dataset.spaceCollection}` : element.dataset.spaceFolder ?? element.dataset.treeId;
            },
        });

        onCleanup(unbind);
    },
    {
        immediate: true,
    },
);

watch(
    function () {
        const state = dragAndDrop.bindings.state.value;

        if (!state?.dragging || props.isTrash || state.activeTarget === (props.selectedFolder?.uid ?? `collection:${props.collection?.uid}`)) {
            return null;
        }

        // Collections can be browsed during a file drag even though files need a folder to be dropped.
        const target = state.activeTarget ? moveFiles.target(state.activeTarget) : null;

        if (!state.canDropHere && state.activeTarget !== moveFiles.sourceTarget && target?.folderUid !== null) {
            return null;
        }

        return state.activeTarget;
    },
    function (uid, _previous, onCleanup) {
        if (!uid) return;

        const timer = setTimeout(
            function () {
                const target = moveFiles.target(uid);

                if (!target) return;

                if (target.folderUid === null) {
                    emit("open-collection", target.collectionUid);
                } else {
                    emit("open-folder", target.folderUid);
                }
            },
            1000,
        );

        onCleanup(function () {
            clearTimeout(timer);
        });
    },
    {
        flush: "sync",
    },
);

const dragPreview = reactive({
    point: null as SpaceDragPoint | null,
    items: [] as SpaceItem[],
});

watch(
    function () { return dragAndDrop.bindings.state.value?.point; },
    function (point) {
        if (point) dragPreview.point = point;
    },
    {
        flush: "sync",
    },
);

watch(
    function () { return dragAndDrop.bindings.state.value?.payload; },
    function (payload) {
        if (!payload) return;

        dragPreview.items = payload.flatMap(function (uid) {
            const item = props.items.find(function (candidate) { return candidate.uid === uid; });

            return item ? [item] : [];
        });
    },
    {
        flush: "sync",
    },
);
</script>

<template>
    <Teleport to="body">
        <Transition enter-active-class="transition-[opacity,scale] duration-200 ease-out motion-reduce:transition-none" enter-from-class="opacity-0 scale-95"
                    leave-active-class="transition-[opacity,scale] duration-200 ease-in motion-reduce:transition-none" leave-to-class="opacity-0 scale-95">
            <div v-if="dragAndDrop.bindings.state.value?.dragging && dragPreview.point" class="pointer-events-none fixed left-0 top-0 z-overlay w-32" :style="{transform: `translate(${dragPreview.point.x + 12}px, ${dragPreview.point.y + 12}px)`}">
                <FileSelectionPreview :items="dragPreview.items" :show-item-count="true" cover />
                <div v-if="dragPreview.items.length === 1" class="absolute inset-x-0 bottom-0 rounded-b-lg bg-linear-to-t from-black/80 to-transparent px-2 pb-2 pt-6 text-white">

                    <!-- File name -->
                    <TruncateMiddle class="block text-xs font-medium">{{ dragPreview.items[0].name }}</TruncateMiddle>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>

<style></style>
