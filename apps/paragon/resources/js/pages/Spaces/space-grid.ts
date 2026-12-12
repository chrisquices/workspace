import { computed, inject, reactive, shallowRef, useTemplateRef, watch, type ComponentPublicInstance, type EmitFn, type InjectionKey, type VNode } from "vue";
import { useSelection } from "workspace-packages/ui-engines/selection/vue";
import type { SelectionRect } from "workspace-packages/ui-engines/selection";
import { useVirtualizer } from "workspace-packages/ui-engines/virtualize/vue";
import { toast } from "workspace-packages/ui/toast";
import type { SpaceGridEvents, SpaceGridSection, SpaceItem, SpaceNavigationProps } from "@/types/space";

export const spaceActions: InjectionKey<{
    open(item: SpaceItem): void
    rememberDeleteFocus: ReturnType<typeof createGridDeleteFocus>["remember"]
    openLocation(uid: string): void
}> = Symbol.for("paragon.spaces.grid.actions");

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

// The grid can unmount before the dialog closes when its last item is deleted.
export function createGridDeleteFocus() {
    let pending: { order: string[], targets: Set<string>, origin: string, location: string } | undefined;

    return {
        remember(items: SpaceItem[], uids: string[], origin: string): void {
            pending = {
                order: items.map(function (item) { return (item.uid); }),
                targets: new Set(uids),
                origin: origin,
                location: window.location.href,
            };
        },

        restore(items: SpaceItem[], focusCard: (uid?: string) => boolean): boolean {
            const previous = pending;

            pending = undefined;

            if (!previous || previous.location !== window.location.href) {
                return false;
            }

            const { order, targets, origin } = previous;
            const remaining = new Set(items.map(function (item) { return (item.uid); }));

            for (const uid of targets) {
                if (remaining.has(uid)) {
                    return remaining.has(origin) && focusCard(origin);
                }
            }

            const index = order.findIndex(function (uid) { return (targets.has(uid)); });
            const next = order.find(function (uid, i) { return (i > index && remaining.has(uid)); })
                ?? order.findLast(function (uid, i) { return (i < index && remaining.has(uid)); });

            return focusCard(next);
        },
    };
}

export function useSpaceGrid(props: Pick<SpaceNavigationProps, "items">, emit: EmitFn<SpaceGridEvents>) {
    const actions = inject(spaceActions);

    if (!actions) {
        throw new Error("ItemsGrid requires useSpaceNavigation in its parent.");
    }

    const { open, openLocation, rememberDeleteFocus } = actions;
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

    const sections = (["Folders", "Files"] as const).map(function (label) {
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

    type GridSection = (typeof sections)[number];

    const visibleSections = computed(() => sections.filter(function (section) { return (section.items.length > 0); }));
    const gridRoot = useTemplateRef<HTMLElement>("gridRoot");
    const layout = computed(() => {
        const items: SpaceItem[] = [];
        const byUid = new Map<string, { section: GridSection, index: number, flatIndex: number }>();

        for (const section of sections) {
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
        element: gridRoot,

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
                    collectIndicesInRect(rect: SelectionRect): number[] {
                        const root = gridRoot.value;

                        if (!root) return [];

                        const bounds = root.getBoundingClientRect();
                        const left = rect.x + bounds.left + root.clientLeft - root.scrollLeft;
                        const top = rect.y + bounds.top + root.clientTop - root.scrollTop;
                        const hits: number[] = [];
                        let offset = 0;

                        for (const section of sections) {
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
                gridRoot.value?.focus({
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
        const root = gridRoot.value;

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

        if (!uid) return false;

        const position = layout.value.byUid.get(uid);

        return !position?.section.state?.items.some(function (entry) { return (entry.index === position.index && entry.item.uid === uid); });
    });

    const navigation = {
        focusAt(section: GridSection, index: number): boolean {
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
                tryFocus(gridRoot.value);
            }
        },
    };

    function cardAt(target: EventTarget | null) {
        if (!(target instanceof Element)) return;

        const card = target.closest<HTMLElement>("[data-item-uid]");

        if (!card || !gridRoot.value?.contains(card)) {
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
        enterFolder: openLocation,

        requestDelete(uid = currentItem.value?.uid): void {
            if (!uid) return;

            const item = itemByUid(uid);

            if (!item) return;

            const uids = selectionBindings.targets(uid);

            rememberDeleteFocus(layout.value.items, uids, uid);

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

                if (next instanceof Node && !gridRoot.value?.contains(next)) {
                    pendingUid.value = null;
                }
            },
        })),

        itemAttrs(item: SpaceItem, index: number) {
            return {
                'data-item-uid': item.uid,
                'data-item-index': index,
                'tabindex': item.uid === tabUid.value ? 0 : -1,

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

        selectionSummary: computed(() => ({
            count: selectionBindings.selectedCount,
            bytes: selectedFiles.value.reduce(function (total, item) { return (total + item.size); }, 0),
        })),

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

            const sections = visibleSections.value;
            const target = getGridArrowTarget(sections, sections.indexOf(position.section), position.index, event.key);

            if (!target) return;

            const section = sections[target.sectionIndex];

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

    return {
        dragItems(uid: string): SpaceItem[] {
            const item = itemByUid(uid);

            if (!item) return [];

            if (!selectionBindings.includesMultiple(uid)) {
                return [item];
            }

            return [item, ...props.items.filter(function (candidate) { return (candidate.uid !== uid && selectionBindings.selectedKeys.has(candidate.uid)); })];
        },

        visibleSections: visibleSections,
        gridRoot: gridRoot,
        cards: cards,
        selection: selectionBindings,
    };
}
