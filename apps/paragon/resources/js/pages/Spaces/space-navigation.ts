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
import type { SelectedSpace, SpaceCollection, SpaceFolder, SpaceItem } from "@/types/space";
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

export function useSpaceGrid(props: { items: SpaceItem[] }) {
    const actions = inject(spaceActions);

    if (!actions) {
        throw new Error("ItemsGrid requires useSpaceNavigation in its parent.");
    }

    const { open, rename, deleteItems, openLocation } = actions;
    const virtualizer = reactive({
        sections: ["Folders", "Files"].map(function (label) {
            const items = computed(() => props.items.filter(function (item) { return ((item.type === "folder") === (label === "Folders")); }));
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
    const indexByUid = computed(() => new Map(orderedItems.value.map(function (item, index) { return ([item.uid, index]); })));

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

                    getItemKey: function (index) {
                        return (items[index].uid);
                    },

                    selector: "[data-item-uid]",

                    getItemIndex: function (element) {
                        return itemIndex(element.getAttribute("data-item-uid"));
                    },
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
                        const hits: number[] = [];
                        let offset = 0;

                        for (const section of virtualizer.sections) {
                            if (section.element && section.engine) {
                                const grid = section.element.getBoundingClientRect();
                                const indices = section.engine.getIndicesInRect({
                                    x: rect.x + bounds.left + root.clientLeft - root.scrollLeft - grid.left,
                                    y: rect.y + bounds.top + root.clientTop - root.scrollTop - grid.top,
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

    const selection = reactive({
        get marquee() { return selectionBindings.marquee; },

        uids: computed(() => new Set(selectionBindings.selected)),

        includesMultiple(uid: string): boolean {
            return this.uids.size > 1 && this.uids.has(uid);
        },

        targets(uid: string): string[] {
            return this.includesMultiple(uid) ? selectionBindings.selected : [uid];
        },

        toggle(uid: string, clickCount = 1): void {
            if (clickCount < 2) {
                selectionBindings.engine?.toggle(itemIndex(uid));
            }
        },
    });

    watch(
        function () {
            return (selectionBindings.state?.marqueeing);
        },
        function (active) {
            if (active) {
                gridRoot.value?.focus({
                    preventScroll: true,
                });
            }
        },
    );

    function focusItem(uid: string): boolean {
        for (const section of virtualizer.visibleSections) {
            const index = section.items.findIndex(function (item) { return (item.uid === uid); });

            if (index >= 0) {
                return navigation.focusAt(section, index);
            }
        }

        return false;
    }

    const tabUid = computed(() => {
        const index = selectionBindings.state?.focused ?? 0;

        return orderedItems.value[index]?.uid ?? orderedItems.value[0]?.uid;
    });
    const tabOnRoot = computed(() => !!tabUid.value && !virtualizer.visibleSections.some(function (section) { return (section.state?.items.some(function ({ item }) { return (item.uid === tabUid.value); })); },
    ));

    const navigation = reactive({
        pendingUid: null as string | null,

        focusedUid(): string | undefined {
            return gridRoot.value?.querySelector<HTMLElement>("[data-item-uid]:focus-within")?.dataset.itemUid;
        },

        move(event: KeyboardEvent, section: (typeof virtualizer.sections)[number], index: number, axis: "row" | "column", step: -1 | 1): void {
            event.preventDefault();

            const columns = section.state?.columns ?? 1;
            const column = index % columns;
            const rowStart = index - column + step * columns;
            let target = section;
            let next = axis === "row" ? rowStart : index + step;

            if (next < 0 || next >= section.items.length) {
                const sections = virtualizer.visibleSections;
                const adjacent = sections[sections.indexOf(section) + step];

                if (!adjacent) return;

                target = adjacent;
                const last = target.items.length - 1;
                const width = target.state?.columns ?? 1;

                next = step > 0 ? 0 : last;
                if (axis === "row") next -= next % width;
            }

            if (axis === "row") {
                const width = target.state?.columns ?? 1;

                next = Math.min(next + Math.min(column, width - 1), target.items.length - 1);
            }

            if (this.focusAt(target, next) && event.shiftKey) {
                const engine = selectionBindings.engine;

                if (!engine) return;

                if (selectionBindings.state?.anchor === null) {
                    engine.setAnchor(itemIndex(section.items[index].uid));
                }

                engine.select(itemIndex(target.items[next].uid), {
                    shift: true,
                });
            }
        },

        focusAt(section: (typeof virtualizer.sections)[number], index: number): boolean {
            this.pendingUid = null;
            const uid = section.items[index].uid;
            const card = section.element?.querySelector<HTMLElement>(`[data-item-index="${index}"]`);

            if (card?.dataset.itemUid === uid) {
                card.focus({
                    preventScroll: true,
                });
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
                void nextTick(() => {
                    if (this.pendingUid === uid && section.items[index]?.uid === uid) {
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

            element.focus({
                preventScroll: true,
            });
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
            case "ArrowLeft": navigation.move(event, section, index, "column", -1);

                break;
            case "ArrowRight": navigation.move(event, section, index, "column", 1);

                break;
            case "ArrowUp": navigation.move(event, section, index, "row", -1);

                break;
            case "ArrowDown": navigation.move(event, section, index, "row", 1);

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
                    selection.toggle(item.uid);
                } else {
                    open(item);
                }

                break;
        }
    }

    function click(event: MouseEvent): void {
        if (event.altKey || event.ctrlKey || (event.shiftKey && event.metaKey)) {
            return;
        }

        const hit = cardAt(event.target);

        if (!hit) return;

        const uid = hit.item.uid;

        if (event.shiftKey) {
            selectionBindings.engine?.select(itemIndex(uid), {
                shift: true,
            });
        } else if (event.metaKey) {
            selection.toggle(uid, event.detail);
        } else {
            selectionBindings.engine?.setAnchor(itemIndex(uid));
        }
    }

    const cards = reactive({
        open: open,
        rename: rename,
        enterFolder: openLocation,

        delete(uid: string) { deleteItems(selection.targets(uid), uid); },

        rootAttrs: computed(() => ({
            tabindex: tabOnRoot.value ? 0 : -1,
            onKeydown: keydown,
            onClick: click,

            onFocus() {
                if (tabOnRoot.value && tabUid.value && !selectionBindings.state?.marqueeing) {
                    focusItem(tabUid.value);
                }
            },

            onBlur() { navigation.pendingUid = null; },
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
                "modelValue": selection.uids.has(item.uid),
                "aria-label": `Select ${item.name}`,

                onClick(event: MouseEvent) {
                    event.stopPropagation();

                    if (event.detail) focusItem(item.uid);
                },

                onDblclick(event: MouseEvent) { event.stopPropagation(); },

                "onUpdate:modelValue": function () { return (selection.toggle(item.uid)); },
            };
        },

        get hasSelection() {
            return selection.uids.size > 0;
        },

        selectionSummary: computed(() => ({
            count: selection.uids.size,
            bytes: props.items.reduce(function (total, item) { return (total + (selection.uids.has(item.uid) ? item.size : 0)); }, 0),
        })),

        get targetUids(): string[] {
            if (selectionBindings.selected.length) {
                return selectionBindings.selected;
            }

            const uid = navigation.focusedUid();

            return uid ? [uid] : [];
        },

        openFocused(): void {
            const uid = navigation.focusedUid();

            if (uid) {
                const item = props.items.find(function (item) { return (item.uid === uid); });

                if (item) open(item);

                return;
            }

            const first = virtualizer.visibleSections[0];

            if (first) navigation.focusAt(first, 0);
        },

        focusedUid: navigation.focusedUid,
        focusItem: focusItem,
        orderedItems: orderedItems,

        clearSelection: function () {
            return selectionBindings.engine?.clear();
        },

        selectAll: function () {
            return (selectionBindings.engine?.selectAll());
        },
    });

    return {
        virtualizer: virtualizer,
        gridRoot: gridRoot,
        cards: cards,
        selection: selection,
    };
}

function dialogFocus() {
    const binding = {
        onClose: undefined as (() => boolean | void) | undefined,
        attrs: {
            "data-block-hotkeys": blockedHotkeys.overlay,

            onCloseAutoFocus(event: Event) {
                const restore = binding.onClose;

                binding.onClose = undefined;

                if (restore && restore() !== false) {
                    event.preventDefault();
                }
            },
        },
    };

    return binding;
}

export function useSpaceNavigation(props: {
    items: SpaceItem[]
    selectedSpace: SelectedSpace
    selectedCollection: SpaceCollection | null
    selectedFolder: SpaceItem | null
    isTrash: boolean
}) {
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

    const deleteDialog = dialogFocus();
    const renameDialog = dialogFocus();
    const folderDialog = dialogFocus();
    let previousFolderUids = new Set<string>();

    const navigation = {
        get destinations() { return destinations.value; },

        deleteDialog: deleteDialog.attrs,
        renameDialog: renameDialog.attrs,
        newFolderDialog: {
            ...folderDialog.attrs,

            onSubmitCapture() {
                previousFolderUids = new Set(props.items.map(function (item) { return (item.uid); }));
            },

            onCreated(name: string) {
                const matches = props.items.filter(function (item) { return (item.type === "folder" && item.name === name && !previousFolderUids.has(item.uid)); });

                if (matches.length === 1) {
                    folderDialog.onClose = function () { return (navigation.focusCard(matches[0].uid)); };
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
            const order = items.map(function (item) { return (item.uid); });
            const removed = new Set(uids);
            const index = order.findIndex(function (uid) { return (removed.has(uid)); });

            if (index < 0) return;

            const location = window.location.href;

            deleteDialog.onClose = function () {
                if (window.location.href !== location) {
                    return false;
                }

                const remaining = new Set(props.items.map(function (item) { return (item.uid); }));

                if (uids.some(function (uid) { return (remaining.has(uid)); })) {
                    if (!originUid || !remaining.has(originUid)) {
                        return false;
                    }

                    navigation.focusCard(originUid);

                    return;
                }

                const next = order
                    .slice(index + 1)
                    .find(function (uid) { return (remaining.has(uid)); })
                    ?? order
                        .slice(0, index)
                        .reverse()
                        .find(function (uid) { return (remaining.has(uid)); });

                navigation.focusCard(next);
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

        focusCard(uid?: string): void {
            if (!uid || !cards.value?.focusItem(uid)) {
                pageSectionContent.value?.$el.focus({
                    preventScroll: true,
                });
            }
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

                handler: function () { cards.value?.clearSelection(); },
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
