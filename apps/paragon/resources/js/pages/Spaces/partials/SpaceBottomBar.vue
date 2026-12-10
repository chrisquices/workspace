<script setup lang="ts">
import { ArrowDown, ArrowDownWideNarrow, ArrowUp, Files, FileType } from "@lucide/vue";
import { computed, reactive, shallowRef } from "vue";
import { router, usePage } from "@inertiajs/vue3";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { Slider } from "workspace-packages/ui/slider";
import type { ListingFilters, SpaceFilterPage } from "@/types/space";
import { queryParams } from "@/wayfinder";

const props = defineProps<{
    sortBy: ListingFilters["sortBy"]
    sortDirection: ListingFilters["sortDirection"]
    types: string[]
    itemCount: number
    gridSize: number[]
}>();

const emit = defineEmits<{ "update:gridSize": [size: number[]] }>();

const listing = reactive({
    page: usePage<SpaceFilterPage>(),
    pending: shallowRef<ListingFilters | null>(null),

    apply(changes: Partial<ListingFilters>): void {
        const current = listing.pending ?? props;
        const requested = {
            sortBy: changes.sortBy ?? current.sortBy,
            sortDirection: changes.sortDirection ?? current.sortDirection,
            types: changes.types ?? current.types,
        };

        listing.pending = requested;
        const query = queryParams({
            mergeQuery: requested,
        });

        router.get(window.location.pathname + query, {}, {
            only: ["items", "filters"],
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onError: toastFirstValidationError,

            onFinish: function () {
                if (listing.pending === requested) {
                    listing.pending = null;
                }
            },
        });
    },
});

const filters = computed(() => listing.pending ?? props);
const sorting = reactive({
    labels: {
        name: "Name",
        type: "Type",
        size: "Size",
        created_at: "Created",
    },
});

const options = computed(() => [
    {
        label: "Folders",
        types: ["folder"],
        value: "folder",
    },
    ...(listing.page.props.config?.fileTypeGroups ?? [])
        .filter(function (group) { return (group.formats.length); })
        .map(function (group) {
            return (({
                label: group.label,
                types: group.formats.map(function (format) { return (format.key); }),
                value: group.type,
            }));
        }),
]);
const fileTypes = reactive({
    label: computed(() => {
        const remaining = new Set(filters.value.types);

        if (!remaining.size) return "All File Types";

        const labels: string[] = [];

        for (const option of options.value) {
            if (option.types.every(function (type) { return (filters.value.types.includes(type)); })) {
                labels.push(option.label);

                for (const type of option.types) remaining.delete(type);
            }
        }

        return [
            ...labels,
            ...Array.from(
                remaining,
                function (type) {
                    return (type
                        .replace(/^extension:/u, "")
                        .toUpperCase());
                },
            ),
        ].join(", ");
    }),

    checked(types: string[]): boolean | "indeterminate" {
        const count = types.filter(function (type) { return (filters.value.types.includes(type)); }).length;

        if (count === 0) return false;

        return count === types.length ? true : "indeterminate";
    },

    set(types: string[], checked: boolean | "indeterminate"): void {
        if (checked === "indeterminate") return;

        const selected = new Set(filters.value.types);

        for (const type of types) {
            if (checked) {
                selected.add(type);
            } else {
                selected.delete(type);
            }
        }

        listing.apply({
            types: [...selected],
        });
    },
});
</script>

<template>
    <footer class="flex h-header-height-sm shrink-0 items-center gap-2 border-t border-border px-4">
        <div class="flex min-w-0 items-center gap-2">
            <span class="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs text-foreground-subtle">
                <Files aria-hidden="true" />
                {{ props.itemCount }} {{ props.itemCount === 1 ? 'item' : 'items' }}
            </span>

            <div class="scrollbar-none flex min-w-0 items-center gap-1 overflow-x-auto py-1">

                <!-- Filter by file type -->
                <DropdownMenu>
                    <DropdownMenuTrigger as-child>
                        <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle" title="Filter by file type">
                            <FileType aria-hidden="true" />
                            <span class="sr-only">Filter by file type</span>
                            <span>{{ fileTypes.label }}</span>
                        </Button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent side="top" align="start">

                        <!-- All File Types -->
                        <DropdownMenuCheckboxItem :model-value="!filters.types.length" @select.prevent @update:model-value="listing.apply({ types: [] })">
                            <span>All File Types</span>
                        </DropdownMenuCheckboxItem>

                        <!-- File type -->
                        <DropdownMenuCheckboxItem
                            v-for="option in options"
                            :key="option.value"
                            :model-value="fileTypes.checked(option.types)"
                            @select.prevent
                            @update:model-value="fileTypes.set(option.types, $event)">
                            <span class="sr-only">File type</span>
                            <span>{{ option.label }}</span>
                        </DropdownMenuCheckboxItem>
                    </DropdownMenuContent>
                </DropdownMenu>

                <!-- Sort by -->
                <DropdownMenu>
                    <DropdownMenuTrigger as-child>
                        <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle" title="Sort by">
                            <ArrowDownWideNarrow aria-hidden="true" />
                            <span class="sr-only">Sort by</span>
                            <span>{{ sorting.labels[filters.sortBy] }}</span>
                        </Button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent side="top" align="start">

                        <DropdownMenuRadioGroup :model-value="filters.sortBy">
                            <DropdownMenuRadioItem
                                v-for="(label, field) in sorting.labels"
                                :key="field"
                                :value="field"
                                @select="listing.apply({ sortBy: field })">
                                {{ label }}
                            </DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                </DropdownMenu>

                <!-- Toggle sort direction -->
                <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle" title="Toggle sort direction" @click.exact="listing.apply({ sortDirection: filters.sortDirection === 'asc' ? 'desc' : 'asc' })">
                    <ArrowUp v-if="filters.sortDirection === 'asc'" aria-hidden="true" />
                    <span class="sr-only">Toggle sort direction</span>
                    <ArrowDown v-if="filters.sortDirection === 'desc'" aria-hidden="true" />
                    <span>{{ filters.sortDirection === 'asc' ? 'Ascending' : 'Descending' }}</span>
                </Button>
            </div>
        </div>

        <!-- Grid item size -->
        <Slider
            size="sm"
            class="ms-auto w-28 shrink-0"
            :model-value="props.gridSize"
            :thumb-attrs="{ 'aria-label': 'Grid item size' }"
            :min="8"
            :max="20"
            :step="1"
            @update:model-value="emit('update:gridSize', $event ?? props.gridSize)" />
    </footer>
</template>

<style></style>
