import { computed, inject, nextTick, provide, reactive, shallowRef, useTemplateRef, watch, type ComponentPublicInstance, type InjectionKey, type VNode } from "vue";
import { router } from "@inertiajs/vue3";
import { useHotkeys } from "workspace-packages/ui-engines/hotkeys/vue";
import { useSelection } from "workspace-packages/ui-engines/selection/vue";
import type { SelectionRect } from "workspace-packages/ui-engines/selection";
import { useVirtualizer } from "workspace-packages/ui-engines/virtualize/vue";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { toast } from "workspace-packages/ui/toast";
import { useFileViewer } from "@/components/FileViewer";
import { useParagonClipboard } from "@/lib/paragon";
import { show as spaceShow } from "@/routes/spaces";
import type { SpaceFolder, SpaceGridSection, SpaceItem, SpaceNavigationProps } from "@/types/space";
import type { Page, PageSectionContent } from "@/components/Page";
import type ItemsGrid from "@/pages/Spaces/partials/ItemsGrid.vue";
import type SpaceSearch from "@/pages/Spaces/partials/SpaceSearch.vue";
import type DialogNewFolder from "@/pages/Spaces/partials/DialogNewFolder.vue";
import type DialogRenameFile from "@/pages/Spaces/partials/DialogRenameFile.vue";
import type AlertDialogDeleteFile from "@/pages/Spaces/partials/AlertDialogDeleteFile.vue";
import type AlertDialogDeleteFiles from "@/pages/Spaces/partials/AlertDialogDeleteFiles.vue";
import type AlertDialogDeleteFilePermanently from "@/pages/Spaces/partials/AlertDialogDeleteFilePermanently.vue";
import type AlertDialogDeleteFilesPermanently from "@/pages/Spaces/partials/AlertDialogDeleteFilesPermanently.vue";

const itemActions = "select-all-items copy-items delete-items paste-items move-items-here";

export const blockedHotkeys = {
    overlay: `open-parent-folder open-focused-item ${itemActions} focus-item-search`,
    search: `${itemActions} clear-item-selection`,
};

const spaceActions: InjectionKey<{
    open(item: SpaceItem): void
    rename(item: SpaceItem): void
    deleteItems(uids: string[], originUid: string): void
    openLocation(uid: string): void
}> = Symbol("space grid actions");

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

function tryFocus(element: HTMLElement | null | undefined): boolean {
    if (!element) return false;
    element.focus({ preventScroll: true });
    return element.ownerDocument.activeElement === element;
}

function getGridArrowTarget(
    sections: readonly SpaceGridSection[],
    sectionIndex: number,
    itemIndex: number,
    key: string,
): { sectionIndex: number, itemIndex: number } | undefined {
    const backward = key === "ArrowLeft" || key === "ArrowUp";

    if (!backward && key !== "ArrowRight" && key !== "ArrowDown") {
        return;
    }

    const step = backward ? -1 : 1;
    const vertical = key === "ArrowUp" || key === "ArrowDown";

    const section = sections[sectionIndex];

    if (!section || !Number.isInteger(itemIndex) || itemIndex < 0 || itemIndex >= section.items.length) {
        return;
    }

    const columns = section.state?.columns ?? 1;
    const column = itemIndex % columns;

    let next = vertical ? itemIndex - column + step * columns : itemIndex + step;

    if (next < 0 || next >= section.items.length) {
        sectionIndex += step;
        const adjacent = sections[sectionIndex];

        if (!adjacent) return;

        next = step > 0 ? 0 : adjacent.items.length - 1;

        if (vertical) {
            next -= next % (adjacent.state?.columns ?? 1);
        }
    }

    if (vertical) {
        const target = sections[sectionIndex];

        next += Math.min(column, (target.state?.columns ?? 1) - 1);
        next = Math.min(next, target.items.length - 1);
    }

    return {
        sectionIndex: sectionIndex,
        itemIndex: next,
    };
}

export function useSpaceGrid(props: Pick<SpaceNavigationProps, "items">) {
    const actions = inject(spaceActions);

    if (!actions) {
        throw new Error("ItemsGrid requires useSpaceNavigation in its parent.");
    }

    const { open, rename, deleteItems, openLocation } = actions;
    const groupedItems = computed(() => {
        const folders: SpaceItem[] = [];
        const files: SpaceItem[] = [];

        for (const item of props.items) {
            if (item.type === "folder") {
                folders.push(item);
            } else {
                files.push(item);
            }
        }

        return {
            Folders: folders,
            Files: files,
        };
    });

    const virtualizer = reactive({
        sections: (["Folders", "Files"] as const).map(function (label) {
            const items = computed(() => groupedItems.value[label]);
            const element = shallowRef<HTMLElement | null>(null);
            const { state, engine } = useVirtualizer<SpaceItem>({
                element: element,

                config: function () {
                    return (({
                        items: {
                            data: items.value,

                            getItemKey: function (item) { return (item.uid); },
                        },
                        layout: {
                            strategy: "virtual",
                        },
                        viewport: {
                            scrollElement: element.value?.closest<HTMLElement>("[data-slot=scroll-area-viewport]") ?? undefined,
                        },
                        events: {
                            onError: function (error) { toast.error(error.message); },
                        },
                    }));
                },
            });

            function setElement(instance: Element | ComponentPublicInstance | null): void {
                const root = instance && "$el" in instance ? instance.$el : instance;

                element.value = root instanceof HTMLElement ? root : null;
            }

            return reactive({
                label: label,
                items: items,
                state: state,
                engine: engine,
                element: element,
                setElement: setElement,
            });
        }),

        get visibleSections() {
            return this.sections.filter(function (section) { return (section.items.length > 0); });
        },
    });

    const gridRoot = useTemplateRef<HTMLElement>("gridRoot");
    const orderedItems = computed(() => virtualizer.sections.flatMap(function (section) { return (section.items); }));
    const indexByUid = computed(() =>
        new Map(orderedItems.value.map(function (item, index) { return ([item.uid, index]); })),
    );

    function itemIndex(uid: string | null): number {
        return uid === null ? -1 : indexByUid.value.get(uid) ?? -1;
    }

    const selectionBindings = reactive(useSelection<string>({
        element: gridRoot,

        config: function () {
            const items = orderedItems.value;

            return {
                items: {
                    count: items.length,

                    getItemKey: function (index) { return (items[index].uid); },

                    selector: "[data-item-uid]",

                    getItemIndex: function (element) { return (itemIndex(element.getAttribute("data-item-uid"))); },
                },
                shortcuts: {
                    enabled: false,
                    page: {
                        enabled: false,
                    },
                },
                marquee: {
                    collectIndicesInRect(rect: SelectionRect): number[] {
                        const root = gridRoot.value;

                        if (!root) return [];

                        const bounds = root.getBoundingClientRect();
                        const left = rect.x + bounds.left + root.clientLeft - root.scrollLeft;
                        const top = rect.y + bounds.top + root.clientTop - root.scrollTop;
                        const hits: number[] = [];
                        let offset = 0;

                        for (const section of virtualizer.sections) {
                            if (section.element && section.engine) {
                                const grid = section.element.getBoundingClientRect();
                                const indices = section.engine.getIndicesInRect({
                                    x: left - grid.left,
                                    y: top - grid.top,
                                    width: rect.width,
                                    height: rect.height,
                                });

                                for (const index of indices) hits.push(offset + index);
                            }

                            offset += section.items.length;
                        }

                        return hits;
                    },
                },
            };
        },
    }));

    function toggleItem(uid: string): void {
        selectionBindings.toggle(itemIndex(uid));
    }

    watch(
        function () { return (selectionBindings.marqueeing); },
        function (active) {
            if (active) {
                gridRoot.value?.focus({
                    preventScroll: true,
                });
            }
        },
    );

    function focusItem(uid: string): boolean {
        let index = itemIndex(uid);

        if (index < 0) return false;

        for (const section of virtualizer.sections) {
            if (index < section.items.length) {
                return navigation.focusAt(section, index);
            }

            index -= section.items.length;
        }

        return false;
    }

    const tabUid = computed(() => {
        const index = selectionBindings.focusedIndex ?? 0;

        return orderedItems.value[index]?.uid ?? orderedItems.value[0]?.uid;
    });
    const tabOnRoot = computed(() => {
        const uid = tabUid.value;

        if (!uid) return false;

        return !virtualizer.visibleSections.some(function (section) { return (section.state?.items.some(function ({ item }) { return (item.uid === uid); })); },
        );
    });

    const navigation = reactive({
        pendingUid: null as string | null,

        focusedUid(): string | undefined {
            return gridRoot.value?.querySelector<HTMLElement>("[data-item-uid]:focus-within")?.dataset.itemUid;
        },

        move(event: KeyboardEvent, section: (typeof virtualizer.sections)[number], index: number): void {
            event.preventDefault();

            const sections = virtualizer.visibleSections;
            const target = getGridArrowTarget(
                sections,
                sections.indexOf(section),
                index,
                event.key,
            );

            if (!target) return;

            const nextSection = sections[target.sectionIndex];

            if (this.focusAt(nextSection, target.itemIndex) && event.shiftKey) {
                selectionBindings.extendRange(
                    itemIndex(section.items[index].uid),
                    itemIndex(nextSection.items[target.itemIndex].uid),
                );
            }
        },

        focusAt(section: (typeof virtualizer.sections)[number], index: number): boolean {
            this.pendingUid = null;
            const uid = section.items[index].uid;
            const card = section.element?.querySelector<HTMLElement>(`[data-item-index="${index}"]`);

            if (card?.dataset.itemUid === uid) {
                if (!tryFocus(card)) return false;

                card.scrollIntoView({
                    block: "nearest",
                    inline: "nearest",
                });

                return true;
            }

            this.pendingUid = uid;

            if (section.engine) {
                section.engine.scrollToIndex(index);
            } else {
                void nextTick(function () {
                    if (navigation.pendingUid === uid && section.items[index]?.uid === uid) {
                        section.engine?.scrollToIndex(index);
                    }
                });
            }

            return true;
        },

        focusOnMount(uid: string, element: unknown): void {
            if (uid !== this.pendingUid || !(element instanceof HTMLElement)) {
                return;
            }

            this.pendingUid = null;

            if (!tryFocus(element)) {
                tryFocus(gridRoot.value);
            }
        },
    });

    function cardAt(target: EventTarget | null) {
        if (!(target instanceof Element)) return;

        const card = target.closest<HTMLElement>("[data-item-uid]");

        if (!card || !gridRoot.value?.contains(card)) {
            return;
        }

        const section = virtualizer.visibleSections.find(function (section) { return (section.element?.contains(card)); });
        const index = Number(card.dataset.itemIndex);
        const item = section?.items[index];

        if (section && item && item.uid === card.dataset.itemUid) {
            return {
                card: card,
                section: section,
                item: item,
                index: index,
            };
        }
    }

    function keydown(event: KeyboardEvent): void {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
            return;
        }

        const hit = cardAt(event.target);

        if (!hit || event.target !== hit.card) return;

        const { section, item, index } = hit;

        switch (event.key) {
            case "ArrowLeft":
            case "ArrowRight":
            case "ArrowUp":
            case "ArrowDown":
                navigation.move(event, section, index);

                break;
            case "Enter":
                if (!event.shiftKey) open(item);

                break;
            case " ":
                if (!event.shiftKey && item.type === "folder") {
                    return;
                }

                event.preventDefault();

                if (event.shiftKey) {
                    toggleItem(item.uid);
                } else {
                    open(item);
                }

                break;
        }
    }

    const cards = reactive({
        open: open,
        rename: rename,
        enterFolder: openLocation,

        delete(uid: string) { deleteItems(selectionBindings.targets(uid), uid); },

        rootAttrs: computed(() => ({
            tabindex: tabOnRoot.value ? 0 : -1,
            onKeydown: keydown,

            onClick(event: MouseEvent) {
                const hit = cardAt(event.target);

                if (hit) {
                    selectionBindings.selectFromClick(itemIndex(hit.item.uid), event);
                }
            },

            onFocus() {
                if (tabOnRoot.value && tabUid.value && !selectionBindings.marqueeing) {
                    focusItem(tabUid.value);
                }
            },

            onFocusout(event: FocusEvent) {
                const next = event.relatedTarget;
                if (next instanceof Node && !gridRoot.value?.contains(next)) {
                    navigation.pendingUid = null;
                }
            },
        })),

        itemAttrs(item: SpaceItem, index: number) {
            return {
                "data-item-uid": item.uid,
                "data-item-index": index,
                "tabindex": item.uid === tabUid.value ? 0 : -1,

                onVnodeMounted(node: VNode) { navigation.focusOnMount(item.uid, node.el); },
            };
        },

        checkboxAttrs(item: SpaceItem) {
            return {
                "tabindex": -1,
                "modelValue": selectionBindings.selectedKeys.has(item.uid),
                "aria-label": `Select ${item.name}`,

                onClick(event: MouseEvent) {
                    event.stopPropagation();

                    if (event.detail) focusItem(item.uid);
                },

                onDblclick(event: MouseEvent) { event.stopPropagation(); },

                "onUpdate:modelValue": function () { return (toggleItem(item.uid)); },
            };
        },

        get hasSelection() {
            return selectionBindings.selectedCount > 0;
        },

        selectionSummary: computed(() => ({
            count: selectionBindings.selectedCount,
            bytes: selectionBindings.selected.reduce(
                function (total, uid) { return (total + (orderedItems.value[itemIndex(uid)]?.size ?? 0)); },
                0,
            ),
        })),

        get targetUids(): string[] {
            return selectionBindings.selectedOrFocused(navigation.focusedUid);
        },

        openFocused(): void {
            const uid = navigation.focusedUid();

            if (uid) {
                const item = orderedItems.value[itemIndex(uid)];

                if (item) open(item);

                return;
            }

            const first = orderedItems.value[0];

            if (first) focusItem(first.uid);
        },

        focusedUid: navigation.focusedUid,
        focusItem: focusItem,
        orderedItems: orderedItems,

        clear: selectionBindings.clear,

        selectAll: selectionBindings.selectAll,
    });

    return {
        virtualizer: virtualizer,
        gridRoot: gridRoot,
        cards: cards,
        selection: selectionBindings,
    };
}

function dialogFocus() {
    const binding = {
        onClose: undefined as (() => boolean) | undefined,
        attrs: {
            "data-block-hotkeys": blockedHotkeys.overlay,

            onCloseAutoFocus(event: Event) {
                const restore = binding.onClose;

                binding.onClose = undefined;

                if (restore?.()) {
                    event.preventDefault();
                }
            },
        },
    };

    return binding;
}

export function useSpaceNavigation(props: SpaceNavigationProps) {
    const dialogNewFolder = useTemplateRef<InstanceType<typeof DialogNewFolder>>("dialogNewFolder");
    const dialogRenameFile = useTemplateRef<InstanceType<typeof DialogRenameFile>>("dialogRenameFile");
    const alertDialogDeleteFile = useTemplateRef<InstanceType<typeof AlertDialogDeleteFile>>("alertDialogDeleteFile");
    const alertDialogDeleteFiles = useTemplateRef<InstanceType<typeof AlertDialogDeleteFiles>>("alertDialogDeleteFiles");
    const alertDialogDeleteFilePermanently = useTemplateRef<InstanceType<typeof AlertDialogDeleteFilePermanently>>("alertDialogDeleteFilePermanently");
    const alertDialogDeleteFilesPermanently = useTemplateRef<InstanceType<typeof AlertDialogDeleteFilesPermanently>>("alertDialogDeleteFilesPermanently");
    const pageSectionContent = useTemplateRef<InstanceType<typeof PageSectionContent>>("pageSectionContent");
    const itemsGrid = useTemplateRef<InstanceType<typeof ItemsGrid>>("itemsGrid");
    const spaceSearch = useTemplateRef<InstanceType<typeof SpaceSearch>>("spaceSearch");
    const page = useTemplateRef<InstanceType<typeof Page>>("page");

    const cards = computed(() => itemsGrid.value?.cards);
    const clipboard = useParagonClipboard();
    const fileViewer = useFileViewer();
    const destinations = computed(() => {
        const destinations = new Map<string, { parentUid: string | null, collectionUid: string, folderUid: string | null }>();

        function index(children: SpaceFolder[], parentUid: string | null): void {
            for (const folder of children) {
                destinations.set(folder.uid, {
                    parentUid: parentUid,
                    collectionUid: folder.collectionUid,
                    folderUid: folder.uid,
                });
                index(folder.children, folder.uid);
            }
        }

        for (const collection of props.selectedSpace.collections) {
            destinations.set(`co-${collection.uid}`, {
                parentUid: null,
                collectionUid: collection.uid,
                folderUid: null,
            });
            index(collection.folders, null);
        }

        return destinations;
    });

    const itemUids = computed(() => new Set(props.items.map(function (item) { return (item.uid); })));
    const deleteDialog = dialogFocus();
    const renameDialog = dialogFocus();
    const folderDialog = dialogFocus();
    let previousFolderUids = new Set<string>();

    const navigation = {
        get destinations() { return destinations.value; },

        deleteDialog: deleteDialog.attrs,
        renameDialog: renameDialog.attrs,
        newFolderDialog: {
            "data-block-hotkeys": folderDialog.attrs["data-block-hotkeys"],
            "onCloseAutoFocus": folderDialog.attrs.onCloseAutoFocus,

            onSubmitCapture() {
                previousFolderUids = itemUids.value;
            },

            onCreated(name: string) {
                let uid: string | undefined;

                for (const item of props.items) {
                    if (item.type !== "folder" || item.name !== name || previousFolderUids.has(item.uid)) {
                        continue;
                    }

                    if (uid !== undefined) return;

                    uid = item.uid;
                }

                if (uid !== undefined) {
                    folderDialog.onClose = function () { return (navigation.focusCard(uid)); };
                }
            },
        },

        newFolder(): void {
            dialogNewFolder.value?.show();
        },

        rename(item: SpaceItem): void {
            renameDialog.onClose = function () { return (navigation.focusCard(item.uid)); };

            dialogRenameFile.value?.show(item);
        },

        deleteSelection(): void {
            if (cards.value?.hasSelection) {
                navigation.deleteItems(cards.value.targetUids);
            }
        },

        deleteItems(uids: string[], originUid?: string): void {
            const items = cards.value?.orderedItems ?? [];
            const removed = new Set(uids);
            const index = items.findIndex(function (item) { return (removed.has(item.uid)); });

            if (index < 0) return;

            const location = window.location.href;

            deleteDialog.onClose = function () {
                if (window.location.href !== location) {
                    return false;
                }

                const remaining = itemUids.value;

                if (uids.some(function (uid) { return (remaining.has(uid)); })) {
                    if (!originUid || !remaining.has(originUid)) {
                        return false;
                    }

                    return navigation.focusCard(originUid);
                }

                for (let i = index + 1; i < items.length; i++) {
                    if (remaining.has(items[i].uid)) {
                        return navigation.focusCard(items[i].uid);
                    }
                }

                for (let i = index - 1; i >= 0; i--) {
                    if (remaining.has(items[i].uid)) {
                        return navigation.focusCard(items[i].uid);
                    }
                }

                return navigation.focusCard();
            };

            if (uids.length === 1) {
                const dialog = props.isTrash ? alertDialogDeleteFilePermanently : alertDialogDeleteFile;

                dialog.value?.show({
                    uid: uids[0],
                    name: items[index].name,
                });
            } else {
                const dialog = props.isTrash ? alertDialogDeleteFilesPermanently : alertDialogDeleteFiles;

                dialog.value?.show({
                    uids: [...uids],
                });
            }
        },

        async focusGrid(): Promise<void> {
            await nextTick();

            const target = itemsGrid.value?.$el ?? pageSectionContent.value?.$el;

            target?.focus({
                preventScroll: true,
            });
        },

        inGrid(): boolean {
            const content = pageSectionContent.value?.$el;
            const active = content?.ownerDocument.activeElement;

            return !!content && (active === content.ownerDocument.body || content.contains(active));
        },

        focusCard(uid?: string): boolean {
            if (uid && cards.value?.focusItem(uid)) {
                return true;
            }

            return tryFocus(pageSectionContent.value?.$el);
        },

        open(item: SpaceItem): void {
            if (item.type === "folder") {
                if (!props.isTrash) {
                    navigation.openLocation(item.uid, function () { return (navigation.focusCard(cards.value?.orderedItems[0]?.uid)); });
                }

                return;
            }

            fileViewer.open(function () { return (props.items); }, item.uid, function (uid) { return (cards.value?.focusItem(uid) ?? false); });
        },

        openLocation(target: string, afterVisit?: () => void): void {
            const destination = destinations.value.get(target);

            if (!destination) return;

            const sameCollection = destination.collectionUid === props.selectedCollection?.uid;
            const url = spaceShow.url(destination.folderUid ? `fo-${destination.folderUid}` : `co-${destination.collectionUid}`, {
                mergeQuery: sameCollection && !props.isTrash ? {} : { search: null },
            });

            router.get(url, {}, {
                preserveState: true,
                viewTransition: false,

                onSuccess: function () { return (afterVisit && nextTick(afterVisit)); },

                onError: toastFirstValidationError,
            });
        },
    };

    provide(spaceActions, navigation);

    useHotkeys({
        config: {
            input: {
                target: globalThis.document ?? null,
            },
        },
        bindings: [
            {
                id: "open-parent-folder",
                keys: "meta+arrowup",
                allowInControls: true,

                when: function () { return (!props.isTrash && !!props.selectedFolder && navigation.inGrid()); },

                handler: function () {
                    const uid = props.selectedFolder?.uid;

                    if (!uid) return;

                    const folder = navigation.destinations.get(uid);

                    if (folder) {
                        navigation.openLocation(folder.parentUid ?? `co-${folder.collectionUid}`, function () { return (navigation.focusCard(uid)); });
                    }
                },
            },
            {
                id: "open-focused-item",
                keys: "meta+arrowdown",
                allowInControls: true,

                when: function () { return (!!props.items.length && navigation.inGrid()); },

                handler: function () { return (cards.value?.openFocused()); },
            },
            {
                id: "focus-item-search",
                keys: "meta+f",
                allowInControls: true,
                allowInEditable: true,

                when: function () { return (spaceSearch.value !== null); },

                handler: function () { return (spaceSearch.value?.focus()); },
            },
            {
                id: "select-all-items",
                keys: "meta+a",
                allowInControls: true,
                allowInEditable: true,

                handler: function () { return (cards.value?.selectAll()); },
            },
            {
                id: "copy-items",
                keys: "meta+c",
                allowInControls: true,
                preventDefault: false,

                when: function () { return (!props.isTrash && !clipboard.processing); },

                handler: function ({ event }) {
                    const uids = cards.value?.targetUids;

                    if (!uids?.length) return;

                    event.preventDefault();
                    clipboard.copy(uids);
                },
            },
            {
                id: "paste-items",
                keys: "meta+v",
                allowInControls: true,

                when: function () { return (clipboard.count > 0 && !clipboard.processing && !!props.selectedCollection && !props.isTrash); },

                handler: function () { return (clipboard.paste(props.selectedFolder?.uid ?? null)); },
            },
            {
                id: "move-items-here",

                // macOS can report Option+V as √.
                keys: ["alt+meta+v", "alt+meta+√"],
                allowInControls: true,
                preventDefault: false,

                when: function () { return (clipboard.count > 0 && !clipboard.processing && !!props.selectedCollection && !props.isTrash); },

                handler: function ({ event }) {
                    if (event.shiftKey) return;

                    event.preventDefault();
                    clipboard.paste(props.selectedFolder?.uid ?? null, true);
                },
            },
            {
                id: "delete-items",
                keys: "meta+backspace",
                allowInControls: true,
                preventDefault: false,

                handler: function ({ event }) {
                    const uids = cards.value?.targetUids;

                    if (!uids?.length) return;

                    if (event.target !== document.body && !page.value?.$el.contains(event.target)) {
                        return;
                    }

                    event.preventDefault();

                    navigation.deleteItems(uids, cards.value?.focusedUid());
                },
            },
            {
                id: "clear-item-selection",
                keys: "escape",
                allowInControls: true,

                when: function () {
                    const root = page.value?.$el as HTMLElement | undefined;

                    return cards.value?.hasSelection === true && !!root?.contains(root.ownerDocument.activeElement);
                },

                handler: function () { cards.value?.clear(); },
            },
        ],
    });

    watch(
        itemsGrid,
        function (gridView) {
            const content = pageSectionContent.value?.$el;

            if (gridView && content && content.ownerDocument.activeElement === content) {
                gridView.$el.focus({
                    preventScroll: true,
                });
            }
        },
        {
            flush: "post",
        },
    );

    return {
        navigation: navigation,
        itemsGrid: itemsGrid,
        cards: cards,
        clipboard: clipboard,
        pageSectionContent: pageSectionContent,
    };
}
