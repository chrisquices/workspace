import { computed, reactive, useTemplateRef, watch, type UnwrapRef } from "vue";
import { useDroppable } from "workspace-packages/ui-engines/droppable/vue";
import { files, type SpaceActions } from "@/lib/file-actions";
import type { Page } from "@/components/blocks/page";
import { useFolderHover, type useSpaceNavigation } from "./space-navigation";
import type { SpaceItem, useSpaceBrowser } from "./space-browser";

type SpaceMovePayload = {
    items: SpaceItem[]
    uids: string[]
    sourceTarget: string
};

export function useSpaceDrag(browser: ReturnType<typeof useSpaceBrowser>, actions: SpaceActions, space: UnwrapRef<ReturnType<typeof useSpaceNavigation>>) {
    const page = useTemplateRef<InstanceType<typeof Page>>("page");
    const content = computed<HTMLElement | undefined>(() => space.pageSectionContent?.$el);

    function destinationFor(payload: SpaceMovePayload, row: HTMLElement) {
        const target = row.dataset.slot === "scroll-area-viewport"
            ? browser.selectedFolder?.uid
            : row.dataset.spaceCollection ?? row.dataset.treeId ?? row.dataset.spaceFolder;

        if (!target || target === payload.sourceTarget || !actions.canMoveItems(payload.uids, target)) return;

        return target;
    }

    const { state, engine } = useDroppable<SpaceMovePayload, HTMLElement>({
        element: function () { return (page.value?.$el as HTMLElement | undefined); },

        config: {
            getPayload(event) {
                if (actions.processing || !event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) {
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
                    sourceTarget: browser.location,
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

                    void actions.moveItems(payload.uids, destination);
                },

                onError: function (error) { files.error = error.message; },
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

    useFolderHover(function () { return (folderUid.value); }, browser.browse);

    // Once hover opens a folder, its empty space is also a drop target.
    watch(
        function () {
            const payload = state.value?.payload;
            const uid = browser.selectedFolder?.uid;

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
