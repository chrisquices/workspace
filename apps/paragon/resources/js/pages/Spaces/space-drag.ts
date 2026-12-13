import { computed, reactive, watch, type UnwrapRef } from "vue";
import { router } from "@inertiajs/vue3";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { useDroppable } from "workspace-packages/ui-engines/droppable/vue";
import { toast } from "workspace-packages/ui/toast";
import { move } from "@/actions/App/Http/Controllers/FileController";
import { useFolderHover, type useSpaceNavigation } from "@/pages/Spaces/space-navigation";
import type { SpaceMovePayload, SpaceNavigationProps } from "@/types/space";

export function useSpaceDrag(props: SpaceNavigationProps, space: UnwrapRef<ReturnType<typeof useSpaceNavigation>>) {
    const content = computed<HTMLElement | undefined>(() => space.pageSectionContent?.$el);
    let processing = false;

    function destinationFor(payload: SpaceMovePayload, row: HTMLElement) {
        let target: string | undefined;

        if (row.dataset.spaceCollection) {
            target = `co-${row.dataset.spaceCollection}`;
        } else if (row.dataset.slot === "scroll-area-viewport") {
            target = props.selectedFolder?.uid;
        } else {
            target = row.dataset.treeId ?? row.dataset.spaceFolder;
        }

        if (processing || !target || target === payload.sourceTarget) {
            return;
        }

        const destination = space.navigation.destinations.get(target);

        if (!destination) return;

        let ancestor = destination.folderUid;

        while (ancestor !== null) {
            if (payload.uids.includes(ancestor)) return;

            ancestor = space.navigation.destinations.get(ancestor)?.parentUid ?? null;
        }

        return destination;
    }

    const { state, engine } = useDroppable<SpaceMovePayload, HTMLElement>({
        element: function () { return (content.value?.closest<HTMLElement>("[data-slot=page]")); },

        config: {
            getPayload(event) {
                if (processing || !event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) {
                    return null;
                }

                if (event.target.closest("button, input, a")) {
                    return null;
                }

                const items = space.cards?.dragItems(event.target);

                if (!items?.length) return null;

                return {
                    items: items,
                    uids: items.map(function (item) { return (item.uid); }),
                    sourceTarget: props.isTrash ? "" : props.selectedFolder?.uid ?? `co-${items[0].collectionUid}`,
                };
            },

            canDrop(payload, row) {
                return !!destinationFor(payload, row);
            },

            drag: {
                suppressClick: true,
                autoScroll: true,
            },

            events: {
                onDrop(payload, row) {
                    const destination = destinationFor(payload, row);

                    if (!destination) return;

                    processing = true;

                    router.patch(move.url(), {
                        uids: payload.uids,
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

                        onFinish: function () { processing = false; },
                    });
                },

                onError: function (error) { return toast.error(error.message); },
            },
        },
    });

    watch(
        engine,
        function (instance, _, onCleanup) {
            if (!instance) return;

            onCleanup(instance.bindTargets({
                selector: "[data-space-folder], [data-space-folder-tree] [data-tree-id], [data-space-folder-tree] [data-space-collection]",
                attributes: ["data-space-folder", "data-tree-id", "data-space-collection"],

                getData: function (element) { return (element); },
            }));
        },
    );

    const row = computed(() => state.value?.canDropHere ? state.value.activeTarget : null);
    const sidebarRow = computed(() => row.value?.closest("[data-space-folder-tree]") ? row.value : null);
    const folderUid = computed(() => row.value?.dataset.spaceFolder);

    useFolderHover(function () { return (folderUid.value); }, space.navigation.openLocation);

    // Once hover opens a folder, its empty space is also a drop target.
    watch(
        function () {
            const payload = state.value?.payload;
            const uid = props.selectedFolder?.uid;

            return payload && uid && uid !== payload.sourceTarget ? uid : null;
        },
        function (uid, _, onCleanup) {
            const viewport = content.value?.querySelector<HTMLElement>("[data-slot=scroll-area-viewport]");

            if (uid && viewport && engine.value) {
                onCleanup(engine.value.registerTarget(viewport, viewport));
            }
        },
        {
            flush: "post",
        },
    );

    return reactive({
        state: state,
        sidebarRow: sidebarRow,
        folderUid: folderUid,
        movingToBackground: computed(() => row.value?.dataset.slot === "scroll-area-viewport"),
    });
}
