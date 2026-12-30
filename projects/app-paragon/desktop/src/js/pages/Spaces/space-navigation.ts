import { computed, nextTick, useTemplateRef, watch } from "vue";
import { useHotkeys } from "lib-strata/headless/hotkeys/vue-adapter";
import { tryFocus } from "@/pages/Spaces/space-grid";
import { usePreview } from "@/components/blocks/preview/utils";
import { files } from "@/lib/file-actions";
import type { PageSectionContent } from "@/components/blocks/page";
import type SpaceItems from "@/pages/Spaces/partials/SpaceItems.vue";
import type SpaceSearch from "@/pages/Spaces/partials/SpaceSearch.vue";
import type { SpaceActions, SpaceBrowser } from "@/types/space";

const itemActions = "select-all-items copy-items delete-items paste-items move-items-here clear-item-selection";

export const blockedHotkeys = {
    overlay: `toggle-details open-parent-folder open-selected-item navigate-grid seek-preview close-preview ${itemActions} focus-item-search`,
    search: itemActions,
};

export function useFolderHover(target: () => string | null | undefined, enter: (uid: string) => void): void {
    watch(
        target,
        function (uid, _, onCleanup) {
            if (!uid) return;

            const timer = setTimeout(function () { return (enter(uid)); }, 2000);

            onCleanup(function () { return (clearTimeout(timer)); });
        },
    );
}

export function useSpaceNavigation(browser: SpaceBrowser, clipboard: SpaceActions, props: { isTrash?: boolean }, toggleDetails?: () => void) {
    const pageSectionContent = useTemplateRef<InstanceType<typeof PageSectionContent>>("pageSectionContent");
    const spaceItems = useTemplateRef<InstanceType<typeof SpaceItems>>("spaceItems");
    const spaceSearch = useTemplateRef<InstanceType<typeof SpaceSearch>>("spaceSearch");

    const cards = computed(() => spaceItems.value?.cards);
    const preview = usePreview();

    watch(
        function () { return (cards.value?.currentItem); },
        function (item) {
            if (!preview.isOpen || !item) return;

            if (item.type === "folder") {
                preview.close();
            } else {
                preview.currentUid = item.uid;
            }
        },
    );

    let pendingVisit: { uid: string, focus: () => void } | undefined;

    watch(
        function () { return (browser.loading); },
        function (loading) {
            if (loading || !pendingVisit) return;

            const visit = pendingVisit;

            pendingVisit = undefined;

            if (browser.location === visit.uid && !browser.error) {
                void nextTick(visit.focus);
            }
        },
        {
            flush: "post",
        },
    );

    function focusGridContent(): void {
        if (!cards.value?.focusRoot()) {
            tryFocus(pageSectionContent.value?.$el);
        }
    }

    const navigation = {
        copySelection(): boolean {
            if (!cards.value?.hasSelection || clipboard.processing) {
                return false;
            }

            clipboard.copy(cards.value.selectedUids);

            return true;
        },

        async focusGrid(): Promise<void> {
            await nextTick();
            focusGridContent();
        },

        focusCard(uid?: string): boolean {
            if (uid && cards.value?.focusItem(uid)) {
                return true;
            }

            return tryFocus(pageSectionContent.value?.$el);
        },

        openFolder(uid: string): void {
            if (props.isTrash) return;

            navigation.openLocation(uid, function () { return (navigation.focusCard(cards.value?.orderedItems[0]?.uid)); });
        },

        openLocation(target: string, afterVisit?: () => void): void {
            pendingVisit = afterVisit ? { uid: target, focus: afterVisit } : undefined;

            browser.browse(target);
        },
    };

    function gridAvailable(): boolean {
        return !files.prompt && !files.trash.length && !files.processing && pageSectionContent.value !== null && !pageSectionContent.value.$el.closest("[inert]");
    }

    function canUseGridShortcuts(): boolean {
        return gridAvailable()
            && !document.activeElement?.closest("input, select, [role=slider], [role=combobox], [role=spinbutton], [popover]")
            && !document.querySelector("dialog[open], [data-state=open]:is([role=dialog], [role=alertdialog], [role=menu], [role=listbox])");
    }

    // Claim arrows before the sidebar tree or a menu trigger handles them.
    useHotkeys({
        config: {
            input: {
                target: globalThis.document ?? null,
                capture: true,
            },
        },
        bindings: [
            {
                id: "navigate-grid",
                keys: [
                    "arrowup",
                    "arrowdown",
                    "arrowleft",
                    "arrowright",
                    "shift+arrowup",
                    "shift+arrowdown",
                    "shift+arrowleft",
                    "shift+arrowright",
                ],
                allowInControls: true,
                stopPropagation: true,
                repeat: true,

                when: function () { return (!!cards.value?.orderedItems.length && canUseGridShortcuts()); },

                handler: function ({ event }) { cards.value?.navigate(event); },
            },
            {
                id: "seek-preview",
                keys: ["alt+arrowleft", "alt+arrowright"],
                allowInControls: true,
                stopPropagation: true,
                repeat: true,

                when() {
                    if (!preview.isOpen || !canUseGridShortcuts()) {
                        return false;
                    }

                    const file = preview.files[preview.index];

                    return file?.type === "video" || file?.type === "audio";
                },

                handler({ event }) {
                    if (!preview.currentUid) return;

                    window.webkit.messageHandlers.seekPreview.postMessage({
                        session: preview.session,
                        uid: preview.currentUid,
                        key: event.key === "ArrowLeft" ? "ArrowLeft" : "ArrowRight",
                    });
                },
            },
            {
                id: "close-preview",
                keys: ["space", "escape"],
                allowInControls: true,
                stopPropagation: true,

                when: () => preview.isOpen && canUseGridShortcuts()
                    && !document.activeElement?.closest("button, a[href], [role=button]"),

                handler() { preview.close(); },
            },
            {
                id: "open-parent-folder",
                keys: ["meta+arrowup", "ctrl+arrowup", "ctrl+meta+arrowup"],
                allowInControls: true,
                stopPropagation: true,

                when: function () { return (!props.isTrash && !!browser.selectedFolder && canUseGridShortcuts()); },

                handler: function () {
                    const uid = browser.selectedFolder?.uid;

                    if (!uid) return;

                    navigation.openLocation(uid.slice(0, uid.lastIndexOf("/")), function () { return (navigation.focusCard(uid)); });
                },
            },
            {
                id: "open-selected-item",
                keys: ["meta+arrowdown", "ctrl+arrowdown", "ctrl+meta+arrowdown"],
                allowInControls: true,
                stopPropagation: true,

                when: function () { return (!!cards.value?.orderedItems.length && canUseGridShortcuts()); },

                handler: function () { return (cards.value?.openSelected()); },
            },
        ],
    });

    const { state: hotkeys } = useHotkeys({
        config: {
            input: {
                target: globalThis.document ?? null,
            },
        },
        bindings: [
            ...(toggleDetails
                ? [
                        {
                            id: "toggle-details",
                            keys: "i",
                            allowInControls: true,
                            when: canUseGridShortcuts,
                            handler: toggleDetails,
                        },
                    ]
                : []),
            {
                id: "focus-item-search",
                keys: "meta+f",
                allowInControls: true,
                allowInEditable: true,

                when: function () { return (spaceSearch.value !== null && gridAvailable()); },

                handler: function () { return (spaceSearch.value?.focus()); },
            },
            {
                id: "select-all-items",
                keys: "mod+a",
                allowInControls: true,

                when: function () { return (!!cards.value && canUseGridShortcuts()); },

                handler: function () { return (cards.value?.selectAll()); },
            },
            {
                id: "copy-items",
                keys: "mod+c",
                allowInControls: true,
                preventDefault: false,

                when: function () {
                    return !props.isTrash && cards.value?.hasSelection === true && !document
                        .getSelection()
                        ?.toString() && canUseGridShortcuts();
                },

                handler: function ({ event }) {
                    if (navigation.copySelection()) {
                        event.preventDefault();
                    }
                },
            },
            {
                id: "paste-items",
                keys: "mod+v",
                allowInControls: true,

                when: function () { return (clipboard.canPasteHere && canUseGridShortcuts()); },

                handler: clipboard.pasteHere,
            },
            {
                id: "move-items-here",

                // macOS can report Option+V as √.
                keys: ["alt+mod+v", "alt+meta+√"],
                allowInControls: true,
                preventDefault: false,

                when: function () { return (clipboard.canMoveHere && canUseGridShortcuts()); },

                handler: function ({ event }) {
                    if (event.shiftKey) return;

                    event.preventDefault();
                    clipboard.moveHere();
                },
            },
            {
                id: "delete-items",
                keys: ["meta+backspace", "meta+delete"],
                allowInControls: true,

                when: function () { return (cards.value?.hasSelection === true && canUseGridShortcuts()); },

                handler: function () { cards.value?.requestDelete(); },
            },
            {
                id: "clear-item-selection",
                keys: "escape",
                allowInControls: true,

                when: function () { return (cards.value?.canCancelSelection === true && canUseGridShortcuts()); },

                handler: function () { cards.value?.cancelSelection(); },
            },
        ],
    });

    function shortcut(id: string): string | undefined {
        const binding = hotkeys.value?.bindings.find(function (binding) { return (binding.id === id); });

        return binding?.shortcuts[0]?.formatted;
    }

    watch(
        cards,
        function (gridView) {
            const content = pageSectionContent.value?.$el;

            if (gridView && content && content.ownerDocument.activeElement === content) {
                focusGridContent();
            }
        },
        {
            flush: "post",
        },
    );

    return {
        navigation: navigation,
        cards: cards,
        clipboard: clipboard,
        clipboardShortcuts: computed(() => ({
            paste: shortcut("paste-items"),
            move: shortcut("move-items-here"),
        })),
        pageSectionContent: pageSectionContent,
        spaceSearch: spaceSearch,
    };
}
