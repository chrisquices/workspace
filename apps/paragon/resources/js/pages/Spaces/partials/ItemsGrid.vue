<script setup lang="ts">
import { computed, reactive, shallowRef, watch, type ComponentPublicInstance } from "vue";
import { useVirtualizer } from "workspace-packages/ui-engines/virtualize/vue";
import { Caption } from "workspace-packages/ui/caption";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { Grid, GridItem, GridItemContent, GridItemLabel } from "workspace-packages/ui/grid";
import { toast } from "workspace-packages/ui/toast";
import { FilePreview } from "@/components/File";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    items: SpaceItem[]
}>();

// region --- Selection ------------------------------------------------------------------------------------------------
const selection = reactive({
    uids: new Set<string>(),
    anchorUid: null as string | null,

    set(uid: string, checked: boolean): void {
        this.anchorUid = uid;

        if (checked) {
            this.uids.add(uid);
        } else {
            this.uids.delete(uid);
        }
    },

    toggle(uid: string): void {
        this.set(uid, !this.uids.has(uid));
    },

    selectAll(): void {
        this.uids = new Set(props.items.map(function (item) { return (item.uid); }));
    },

    clear(): void {
        this.uids.clear();

        this.anchorUid = null;
    },

    selectRange(uid: string): void {
        const items = virtualizer.sections.flatMap(function (section) { return (section.items); });
        const end = items.findIndex(function (item) { return (item.uid === uid); });

        if (end < 0) return;

        const anchor = items.findIndex(item => item.uid === this.anchorUid);
        const start = anchor < 0 ? end : anchor;

        if (anchor < 0) this.anchorUid = uid;

        this.uids = new Set(items
            .slice(Math.min(start, end), Math.max(start, end) + 1)
            .map(function (item) { return (item.uid); }));
    },

    prune(items: SpaceItem[]): void {
        if (!this.uids.size && this.anchorUid === null) {
            return;
        }

        const currentUids = new Set(items.map(function (item) { return (item.uid); }));

        if (this.anchorUid !== null && !currentUids.has(this.anchorUid)) {
            this.anchorUid = null;
        }

        for (const uid of this.uids) {
            if (!currentUids.has(uid)) {
                this.uids.delete(uid);
            }
        }
    },
});

watch(function () { return (props.items); }, function (items) { return (selection.prune(items)); });

defineExpose({
    get hasSelection() { return selection.uids.size > 0; },

    clearSelection: function () { selection.clear(); },

    selectAll: function () { return (selection.selectAll()); },
});

// endregion

// region --- Grid Virtualization --------------------------------------------------------------------------------------
function useGridSection(label: string, include: (item: SpaceItem) => boolean) {
    const items = computed(() => props.items.filter(include));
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
                    scrollElement: element.value?.closest<HTMLElement>("[data-slot=\"scroll-area-viewport\"]") ?? undefined,
                },
                events: {
                    onError: function (error) { return (toast.error(error.message)); },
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
}

const virtualizer = reactive({
    sections: [
        useGridSection("Folders", function (item) { return (item.type === "folder"); }),
        useGridSection("Files", function (item) { return (item.type !== "folder"); }),
    ],

    get visibleSections() {
        return this.sections.filter(function (section) { return (section.items.length > 0); });
    },
});

// endregion

// region --- Keyboard Navigation --------------------------------------------------------------------------------------
const navigation = reactive({
    pendingUid: null as string | null,

    move(section: ReturnType<typeof useGridSection>, index: number, axis: "row" | "column", step: -1 | 1): void {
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

        this.pendingUid = null;
        const card = target.element?.querySelector<HTMLElement>(`[data-item-index="${next}"]`);

        if (card) {
            card.focus({
                preventScroll: true,
            });
            card.scrollIntoView({
                block: "nearest",
                inline: "nearest",
            });

            return;
        }

        this.pendingUid = target.items[next].uid;

        target.engine?.scrollToIndex(next);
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
// endregion

</script>

<template>
    <section v-for="section in virtualizer.visibleSections" :key="section.label" class="mx-4 mb-4">
        <div class="flex items-center gap-3">
            <Caption as="h2">{{ section.label }}</Caption>

            <span class="flex-1 border-t border-border-faint" aria-hidden="true" />
        </div>

        <Grid
            :ref="section.setElement"
            as="ul"
            class="mt-2"
            :style="section.state?.containerStyle">
            <GridItem
                v-for="{ item, index, style } in section.state?.items ?? []"
                :key="item.uid"
                as="li"
                :selected="selection.uids.has(item.uid)"
                :data-item-index="index"
                tabindex="0"
                class="bg-surface solid-surface noise-texture px-2 pt-2 pb-0 focus:ring-1 focus:ring-accent/20 focus:bg-accent/18"
                :style="style"
                @click.exact="selection.anchorUid = item.uid"
                @click.meta.exact="selection.toggle(item.uid)"
                @mousedown.shift.exact.prevent
                @click.shift.exact="selection.selectRange(item.uid)"
                @keydown.left.self.exact.prevent="navigation.move(section, index, 'column', -1)"
                @keydown.right.self.exact.prevent="navigation.move(section, index, 'column', 1)"
                @keydown.up.self.exact.prevent="navigation.move(section, index, 'row', -1)"
                @keydown.down.self.exact.prevent="navigation.move(section, index, 'row', 1)"
                @vue:mounted="navigation.focusOnMount(item.uid, $event.el)">
                <GridItemContent>
                    <FilePreview
                        ref="filePreview"
                        :key="`file-preview-${item.uid}`"
                        :item="item" />

                    <Checkbox
                        class="absolute top-2 right-2 z-10 size-5 rounded-full"
                        :class="{ '[@media(hover:hover)]:opacity-0 group-hover/grid-item:opacity-100 group-focus-within/grid-item:opacity-100': !selection.uids.size }"
                        :model-value="selection.uids.has(item.uid)"
                        :aria-label="`Select ${item.name}`"
                        @click.stop
                        @update:model-value="selection.set(item.uid, $event === true)" />

                    <div class="pointer-events-none absolute right-2 bottom-2 flex flex-col items-end gap-1 text-2xs text-foreground text-shadow-[1px_1px_1px_#000c] group">
                        <span v-if="item.extension" class="tabular-nums opacity-0 duration-100 group-hover/grid-item:opacity-100">{{ item.extension.toUpperCase() }}</span>
                        <span v-if="item.sizeFormatted" class="tabular-nums opacity-0 duration-100 group-hover/grid-item:opacity-100">{{ item.sizeFormatted }}</span>
                        <span v-if="item.dimensions" class="tabular-nums opacity-0 duration-100 group-hover/grid-item:opacity-100">{{ item.dimensions }}</span>
                        <span v-if="item.durationFormatted" class="tabular-nums">{{ item.durationFormatted }}</span>
                    </div>
                </GridItemContent>

                <GridItemLabel :name="item.name" variant="below" class="px-0.5" />
            </GridItem>
        </Grid>
    </section>
</template>

<style></style>
