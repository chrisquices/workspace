import { computed, inject, reactive, shallowRef, useTemplateRef, watch, type ComponentPublicInstance, type InjectionKey, type VNode } from "vue";
import { useSelection } from "workspace-packages/ui-engines/selection/vue";
import type { SelectionRect } from "workspace-packages/ui-engines/selection";
import { useVirtualizer } from "workspace-packages/ui-engines/virtualize/vue";
import { toast } from "workspace-packages/ui/toast";
import type { SpaceGridSection, SpaceItem, SpaceNavigationProps } from "@/types/space";

export const spaceActions: InjectionKey<{
    open(item: SpaceItem): void
    rename(item: SpaceItem): void
    deleteItems(uids: string[], originUid: string): void
    openLocation(uid: string): void
}> = Symbol("space grid actions");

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

        return position ? navigation.focusAt(position.section, position.index) : false;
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

    const tabUid = computed(() => {
        const index = selectionBindings.focusedIndex ?? 0;

        return layout.value.items[index]?.uid ?? layout.value.items[0]?.uid;
    });
    const tabOnRoot = computed(() => {
        const uid = tabUid.value;

        if (!uid) return false;

        const position = layout.value.byUid.get(uid);

        return !position?.section.state?.items.some(function (entry) { return (entry.index === position.index && entry.item.uid === uid); });
    });

    const navigation = {

        focusedUid(): string | undefined {
            return gridRoot.value?.querySelector<HTMLElement>("[data-item-uid]:focus-within")?.dataset.itemUid;
        },

        move(event: KeyboardEvent, section: GridSection, index: number): void {
            event.preventDefault();

            const sections = visibleSections.value;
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
            section: section,
            index: index,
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

        checkboxAttrs(item: SpaceItem) {
            return {
                'tabindex': -1,
                'modelValue': selectionBindings.selectedKeys.has(item.uid),
                'aria-label': `Select ${item.name}`,

                'onClick'(event: MouseEvent) {
                    event.stopPropagation();

                    if (event.detail) focusItem(item.uid);
                },

                'onDblclick'(event: MouseEvent) { event.stopPropagation(); },

                'onUpdate:modelValue': function () { return (toggleItem(item.uid)); },
            };
        },

        get hasSelection() {
            return selectionBindings.selectedCount > 0;
        },

        selectedFiles: selectedFiles,

        selectionSummary: computed(() => ({
            count: selectionBindings.selectedCount,
            bytes: selectedFiles.value.reduce(function (total, item) { return (total + item.size); }, 0),
        })),

        get targetUids(): string[] {
            return selectionBindings.selectedOrFocused(navigation.focusedUid);
        },

        openFocused(): void {
            const uid = navigation.focusedUid();

            if (uid) {
                const item = itemByUid(uid);

                if (item) open(item);

                return;
            }

            const first = layout.value.items[0];

            if (first) focusItem(first.uid);
        },

        focusedUid: navigation.focusedUid,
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
