import { router } from "@inertiajs/vue3";
import { useTimeoutFn } from "@vueuse/core";
import { show as spaceShow } from "@/routes/spaces";
import type { LocalPreferences } from "@/types/local-preferences";
import { computed, inject, reactive, shallowRef, useTemplateRef, watch, type ComponentPublicInstance, type EmitFn, type VNode } from "vue";
import { useSelection } from "workspace-packages/ui-engines/selection/vue";
import type { SelectionRect } from "workspace-packages/ui-engines/selection";
import { useVirtualizer } from "workspace-packages/ui-engines/virtualize/vue";
import { toast } from "workspace-packages/ui/toast";
import { rememberDeleteFocusKey } from "@/pages/Spaces/space-selection";
import type { SpaceItemEvents, SpaceGridSection, SpaceItem, SpaceNavigationProps, SpaceSelectionSummary } from "@/types/space";

export function tryFocus(element: HTMLElement | null | undefined): boolean {
    if (!element) return false;

    element.focus({
        preventScroll: true,
    });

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

function useGridSections(props: Pick<SpaceNavigationProps, "items">) {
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

    return (["Folders", "Files"] as const).map(function (label) {
        const element = shallowRef<HTMLElement | null>(null);
        const items = computed(() => groupedItems.value[label]);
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
    });
}

export function useSpaceItems(
    props: Pick<SpaceNavigationProps, "items" | "isTrash"> & { mode: LocalPreferences["space.view-mode"] },
    emit: EmitFn<SpaceItemEvents>,
) {
    const rememberDeleteFocus = inject(rememberDeleteFocusKey);
    const itemsRoot = useTemplateRef<HTMLElement>("itemsRoot");
    const gridSections = useGridSections(props);
    const visibleSections = computed(() => gridSections.filter(function (section) { return (section.items.length); }));
    const tableSection = {
        get items() { return props.items; },

        get element() { return itemsRoot.value; },

        state: null,
        engine: null,
    };

    type Section = (typeof gridSections)[number] | typeof tableSection;
    const sections = computed<Section[]>(() => props.mode === "grid" ? visibleSections.value : [tableSection]);

    const prefetch = useTimeoutFn(
        function (uid: string) {
            router.prefetch(spaceShow.url(`fo-${uid}`, {
                mergeQuery: {},
            }), {}, {
                cacheTags: ["space"],
            });
        },
        75,
        {
            immediate: false,
        },
    );

    const layout = computed(() => {
        const items: SpaceItem[] = [];
        const byUid = new Map<string, { section: Section, index: number, flatIndex: number }>();

        for (const section of sections.value) {
            for (const [index, item] of section.items.entries()) {
                byUid.set(item.uid, {
                    section: section,
                    index: index,
                    flatIndex: items.length,
                });
                items.push(item);
            }
        }

        return {
            items: items,
            byUid: byUid,
        };
    });

    function itemIndex(uid: string | null): number {
        return uid === null ? -1 : layout.value.byUid.get(uid)?.flatIndex ?? -1;
    }

    function itemByUid(uid: string): SpaceItem | undefined {
        return layout.value.items[itemIndex(uid)];
    }

    const selectionBindings = reactive(useSelection<string>({
        element: itemsRoot,

        config: function () {
            const items = layout.value.items;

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
                    enabled: props.mode === "grid",

                    collectIndicesInRect(rect: SelectionRect): number[] {
                        const root = itemsRoot.value;

                        if (!root) return [];

                        const bounds = root.getBoundingClientRect();
                        const left = rect.x + bounds.left + root.clientLeft - root.scrollLeft;
                        const top = rect.y + bounds.top + root.clientTop - root.scrollTop;
                        const hits: number[] = [];
                        let offset = 0;

                        for (const section of sections.value) {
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

    const selectedFiles = computed(() => selectionBindings.selected
        .map(itemByUid)
        .filter(function (item): item is SpaceItem { return (item !== undefined); }),
    );

    function toggleItem(uid: string): void {
        selectionBindings.toggle(itemIndex(uid));
    }

    watch(
        function () { return (selectionBindings.marqueeing); },
        function (active) {
            if (active) {
                itemsRoot.value?.focus({
                    preventScroll: true,
                });
            }
        },
    );

    function focusItem(uid: string): boolean {
        const position = layout.value.byUid.get(uid);

        if (!position || !navigation.focusAt(position.section, position.index)) {
            return false;
        }

        if (selectionBindings.selectedKeys.has(uid)) {
            selectionBindings.engine?.setFocused(position.flatIndex);
        } else {
            selectionBindings.engine?.select(position.flatIndex);
        }

        return true;
    }

    function focusRoot(): boolean {
        const root = itemsRoot.value;

        if (!root) return false;

        root.focus({
            preventScroll: true,
        });

        return root.contains(root.ownerDocument.activeElement);
    }

    const pendingUid = shallowRef<string | null>(null);

    watch(
        function () {
            if (pendingUid.value === null) return;

            const position = layout.value.byUid.get(pendingUid.value);

            if (position) {
                return {
                    index: position.index,
                    engine: position.section.engine,
                };
            }
        },
        function (target) {
            if (target) {
                target.engine?.scrollToIndex(target.index);
            } else {
                pendingUid.value = null;
            }
        },
        {
            flush: "post",
        },
    );

    const currentItem = computed(() => {
        const index = selectionBindings.focusedIndex;
        const item = index === null ? undefined : layout.value.items[index];

        return item && selectionBindings.selectedKeys.has(item.uid) ? item : selectedFiles.value[0];
    });
    const tabUid = computed(() => currentItem.value?.uid ?? layout.value.items[0]?.uid);
    const tabOnRoot = computed(() => {
        const uid = tabUid.value;

        if (!uid || props.mode === "table") return false;

        const position = layout.value.byUid.get(uid);

        return !position?.section.state?.items.some(function (entry) { return (entry.index === position.index && entry.item.uid === uid); });
    });

    const navigation = {
        focusAt(section: Section, index: number): boolean {
            pendingUid.value = null;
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

            pendingUid.value = uid;

            return true;
        },

        focusOnMount(uid: string, element: unknown): void {
            if (uid !== pendingUid.value || !(element instanceof HTMLElement)) {
                return;
            }

            pendingUid.value = null;

            if (!tryFocus(element)) {
                tryFocus(itemsRoot.value);
            }
        },
    };

    function cardAt(target: EventTarget | null) {
        if (!(target instanceof Element)) return;

        const card = target.closest<HTMLElement>("[data-item-uid]");

        if (!card || !itemsRoot.value?.contains(card)) {
            return;
        }

        const uid = card.dataset.itemUid;
        const position = uid === undefined ? undefined : layout.value.byUid.get(uid);

        if (!position || !position.section.element?.contains(card) || position.index !== Number(card.dataset.itemIndex)) {
            return;
        }

        const { section, index, flatIndex } = position;

        return {
            card: card,
            flatIndex: flatIndex,
            item: section.items[index],
        };
    }

    function open(item: SpaceItem): void {
        emit("open", item);
    }

    function keydown(event: KeyboardEvent): void {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
            return;
        }

        const hit = cardAt(event.target);

        if (!hit || event.target !== hit.card) return;

        const { item } = hit;

        switch (event.key) {
            case "Enter":
                if (!event.shiftKey) open(item);

                break;
            case " ":
                event.preventDefault();

                if (!event.shiftKey && item.type === "folder") {
                    return;
                }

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

        dragItems(target: EventTarget | null): SpaceItem[] {
            const item = cardAt(target)?.item;

            if (!item) return [];

            if (!selectionBindings.includesMultiple(item.uid)) {
                return [item];
            }

            return [item, ...selectedFiles.value.filter(function (candidate) { return (candidate.uid !== item.uid); })];
        },

        requestDelete(uid = currentItem.value?.uid): void {
            if (!uid) return;

            const item = itemByUid(uid);

            if (!item) return;

            const uids = selectionBindings.targets(uid);
            const content = itemsRoot.value?.closest<HTMLElement>("[data-slot=page-section-content]");

            rememberDeleteFocus?.(
                layout.value.items,
                uids,
                uid,
                function (target) {
                    return (target && focusItem(target)) || tryFocus(content);
                },
            );

            if (uids.length === 1) {
                emit("delete-file", {
                    uid: item.uid,
                    name: item.name,
                });
            } else {
                emit("delete-files", {
                    uids: [...uids],
                });
            }
        },

        rootAttrs: computed(() => ({
            tabindex: tabOnRoot.value ? 0 : -1,
            onKeydown: keydown,

            onClick(event: MouseEvent) {
                const hit = cardAt(event.target);

                if (hit) {
                    selectionBindings.selectFromClick(hit.flatIndex, event);
                }
            },

            onFocus() {
                if (tabOnRoot.value && tabUid.value && !selectionBindings.marqueeing) {
                    focusItem(tabUid.value);
                }
            },

            onFocusout(event: FocusEvent) {
                const next = event.relatedTarget;

                if (next instanceof Node && !itemsRoot.value?.contains(next)) {
                    pendingUid.value = null;
                }
            },
        })),

        itemAttrs(item: SpaceItem, index: number) {
            const folder = item.type === "folder" && !props.isTrash;

            return {
                'data-item-uid': item.uid,
                'data-space-folder': folder ? item.uid : undefined,
                'data-item-index': index,
                'tabindex': item.uid === tabUid.value ? 0 : -1,

                'onPointerenter'(event: PointerEvent) {
                    if (folder && !event.buttons && event.pointerType !== "touch") {
                        prefetch.start(item.uid);
                    }
                },

                'onPointerleave': prefetch.stop,

                'onVnodeMounted'(node: VNode) { navigation.focusOnMount(item.uid, node.el); },
            };
        },

        get hasSelection() {
            return selectionBindings.selectedCount > 0;
        },

        get canCancelSelection() {
            return selectionBindings.marqueeing || this.hasSelection;
        },

        cancelSelection(): void {
            selectionBindings.engine?.cancel();
        },

        selectedFiles: selectedFiles,

        selectionSummary: computed<SpaceSelectionSummary>(() => {
            const count = selectionBindings.selectedCount;
            let bytes = 0;
            let folders = 0;

            for (const item of selectedFiles.value) {
                bytes += item.size;
                if (item.type === "folder") folders++;
            }

            return {
                count: count,
                files: count - folders,
                folders: folders,
                bytes: bytes,
            };
        }),

        get selectedUids(): string[] {
            return selectionBindings.selected;
        },

        navigate(event: KeyboardEvent): void {
            const current = currentItem.value;

            if (!current) {
                const backward = event.key === "ArrowUp" || event.key === "ArrowLeft";
                const item = layout.value.items.at(backward ? -1 : 0);

                if (item) focusItem(item.uid);

                return;
            }

            const position = layout.value.byUid.get(current.uid);

            if (!position) return;

            const activeSections = sections.value;
            const target = getGridArrowTarget(activeSections, activeSections.indexOf(position.section), position.index, event.key);

            if (!target) return;

            const section = activeSections[target.sectionIndex];

            if (!navigation.focusAt(section, target.itemIndex)) {
                return;
            }

            const nextIndex = itemIndex(section.items[target.itemIndex].uid);

            if (event.shiftKey) {
                selectionBindings.extendRange(position.flatIndex, nextIndex);
            } else {
                selectionBindings.engine?.select(nextIndex);
            }
        },

        openSelected(): void {
            if (currentItem.value) {
                open(currentItem.value);
            } else if (layout.value.items.length) {
                focusItem(layout.value.items[0].uid);
            }
        },

        currentItem: currentItem,
        focusItem: focusItem,

        get orderedItems() { return layout.value.items; },

        focusRoot: focusRoot,

        clear: selectionBindings.clear,

        selectAll: selectionBindings.selectAll,
    });

    return reactive({
        visibleSections: visibleSections,
        cards: cards,
        selection: selectionBindings,
    });
}

export type SpaceItemsView = ReturnType<typeof useSpaceItems>;
