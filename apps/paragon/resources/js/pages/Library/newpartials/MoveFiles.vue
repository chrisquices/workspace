<script setup lang="ts">
import { computed, reactive, watch } from "vue";
import { toast } from "workspace-packages/ui/toast";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { useDroppable } from "workspace-packages/ui-engines/droppable/vue";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import FileController from "@/actions/App/Http/Controllers/FileController";
import SelectionPreview from "@/pages/Library/newpartials/SelectionPreview.vue";
import type { LibraryFolder, LibraryItem } from "@/types/library";

const props = defineProps<{
    libraryUid: string;
    element: HTMLElement | null;
    items: LibraryItem[];
    folders: LibraryFolder[];
    selectedFolder: LibraryFolder[];
    selectedUids: string[];
    isTrash: boolean;
}>();

const emit = defineEmits<{
    "open-folder": [uid: string];
}>();

const moveFilesForm = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        uids: [] as string[],
        sourceLibraryUid: props.libraryUid,
        destinationLibraryUid: props.libraryUid,
        destinationFolderUid: null as string | null,

        handleSubmit(uids: string[], targetUid: string): void {
            if (this.processing) return;
            if (!moveFiles.canDrop(uids, targetUid)) return;

            this.uids = uids.slice();
            this.sourceLibraryUid = props.libraryUid;
            this.destinationLibraryUid = props.libraryUid;
            this.destinationFolderUid = targetUid === "/" ? null : targetUid;
            this.submit();
        },

        submit(): void {
            this.patch(FileController.move().url, {
                invalidateCacheTags: ["library"],
                only: ["items", "folders"],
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
    sourceFolderUid: "/",

    getPayload(event: PointerEvent): string[] | null {
        if (props.isTrash || moveFilesForm.processing || event.button !== 0 || !event.isPrimary) return null;
        if (!(event.target instanceof Element) || event.target.closest('input, button, a, [role="checkbox"], [role="slider"]')) return null;

        const uid = event.target.closest<HTMLElement>("[data-library-file]")?.dataset.libraryFile;
        if (!uid) return null;

        moveFiles.sourceFolderUid = props.selectedFolder.at(-1)?.uid ?? "/";

        return props.selectedUids.includes(uid) ? [uid, ...props.selectedUids.filter(function (selectedUid) {
            return selectedUid !== uid;
        })] : [uid];
    },

    canDrop(uids: string[], targetUid: string): boolean {
        if (props.isTrash || moveFilesForm.processing || targetUid === "trash" || targetUid === moveFiles.sourceFolderUid || uids.includes(targetUid)) return false;

        function containsTarget(folder: LibraryFolder): boolean {
            if (uids.includes(folder.uid) && folder.children.some(containsDestination)) return true;
            return folder.children.some(containsTarget);
        }

        function containsDestination(folder: LibraryFolder): boolean {
            return folder.uid === targetUid || folder.children.some(containsDestination);
        }

        return !props.folders.some(containsTarget);
    },
});

const droppable = useDroppable<string[], string>({
    element: computed(function () { return props.element; }),
    config: {
        getPayload: moveFiles.getPayload,
        canDrop: moveFiles.canDrop,
        drag: {suppressClick: true, autoScroll: true},
        events: {
            onDrop: function (uids, targetUid) {
                moveFilesForm.handleSubmit(uids, targetUid);
            },
            onError: function (error) {
                toast.error(error.message);
            },
        },
    },
});

watch(droppable.engine, function (engine, _previous, onCleanup) {
    if (!engine) return;

    const unbind = engine.bindTargets({
        selector: "[data-library-folder], [data-library-folder-tree] [data-tree-id]",
        attributes: ["data-library-folder", "data-tree-id"],
        activeAttribute: "data-drop-active",
        getData: function (element) {
            return element.dataset.libraryFolder ?? element.dataset.treeId;
        },
    });
    onCleanup(unbind);
}, {immediate: true});

watch(function () {
    const state = droppable.state.value;
    if (!state?.dragging || props.isTrash || state.activeTarget === (props.selectedFolder.at(-1)?.uid ?? "/")) return null;
    // Returning to the source folder is valid navigation, even though moving there would do nothing.
    if (!state.canDropHere && state.activeTarget !== moveFiles.sourceFolderUid) return null;

    return state.activeTarget;
}, function (uid, _previous, onCleanup) {
    if (!uid) return;

    const timer = setTimeout(function () {
        emit("open-folder", uid);
    }, 1000);

    onCleanup(function () {
        clearTimeout(timer);
    });
}, {flush: "sync"});

const dragPreview = reactive({
    point: null as {x: number; y: number} | null,
    items: [] as LibraryItem[],
});

watch(function () { return droppable.state.value?.point; }, function (point) {
    if (point) dragPreview.point = point;
}, {flush: "sync"});

watch(function () { return droppable.state.value?.payload; }, function (payload) {
    if (!payload) return;

    dragPreview.items = payload.flatMap(function (uid) {
        const item = props.items.find(function (candidate) { return candidate.uid === uid; });
        return item ? [item] : [];
    });
}, {flush: "sync"});
</script>

<template>
    <Teleport to="body">
        <Transition enter-active-class="transition-[opacity,scale] duration-200 ease-out motion-reduce:transition-none" enter-from-class="opacity-0 scale-95"
                    leave-active-class="transition-[opacity,scale] duration-200 ease-in motion-reduce:transition-none" leave-to-class="opacity-0 scale-95">
            <div v-if="droppable.state.value?.dragging && dragPreview.point" class="pointer-events-none fixed left-0 top-0 z-overlay w-32"
                 :style="{transform: `translate(${dragPreview.point.x + 12}px, ${dragPreview.point.y + 12}px)`}">
                <SelectionPreview :items="dragPreview.items" :show-item-count="true" class="[&_img]:object-cover" />
                <div v-if="dragPreview.items.length === 1" class="absolute inset-x-0 bottom-0 rounded-b-lg bg-linear-to-t from-black/80 to-transparent px-2 pb-2 pt-6 text-white">
                    <TruncateMiddle class="block text-xs font-medium">{{ dragPreview.items[0].name }}</TruncateMiddle>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>
