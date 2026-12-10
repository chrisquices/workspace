<script setup lang="ts">
import { ArrowDown, ArrowDownWideNarrow, ArrowUp, Files, FileType } from "@lucide/vue";
import { computed, reactive, shallowRef } from "vue";
import { router, usePage } from "@inertiajs/vue3";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import { Slider } from "workspace-packages/ui/slider";
import type { SpaceFilterPage } from "@/types/space";
import { queryParams } from "@/wayfinder";

const props = defineProps<{
    itemCount: number
    sortBy: "name" | "type" | "size" | "created_at"
    sortDirection: "asc" | "desc"
    types: string[]
}>();

const gridSize = defineModel<number[]>("gridSize", { required: true });
const page = usePage<SpaceFilterPage>();
type ListingFilters = Pick<typeof props, "sortBy" | "sortDirection" | "types">;
const pending = shallowRef<ListingFilters | null>(null);
const filters = computed(() => pending.value ?? props);

function applyFilters(changes: Partial<ListingFilters>): void {
    const { sortBy, sortDirection, types } = filters.value;
    const requested = { sortBy, sortDirection, types, ...changes };
    pending.value = requested;
    const query = queryParams({ mergeQuery: requested });
    router.get(window.location.pathname + query, {}, {
        only: ["items", "filters"],
        preserveState: true,
        preserveScroll: true,
        replace: true,
        onError: toastFirstValidationError,
        onFinish: () => {
            if (pending.value === requested) pending.value = null;
        },
    });
}

const sorting = reactive({
    labels: { name: "Name", type: "Type", size: "Size", created_at: "Created" },
});

const options = computed(() => [
    { label: "Folders", types: ["folder"], value: "folder" },
    ...(page.props.config?.fileTypeGroups ?? []).filter(group => group.formats.length).map(group => ({
        label: group.label,
        types: group.formats.map(format => format.key),
        value: group.type,
    })),
]);

const fileTypes = reactive({
    label: computed(() => {
        const remaining = new Set(filters.value.types);
        if (!remaining.size) return "All File Types";

        const labels: string[] = [];
        for (const option of options.value) {
            if (option.types.every(type => filters.value.types.includes(type))) {
                labels.push(option.label);
                for (const type of option.types) remaining.delete(type);
            }
        }
        return [...labels, ...Array.from(remaining, type => type.replace(/^extension:/u, "").toUpperCase())].join(", ");
    }),

    checked(types: string[]): boolean | "indeterminate" {
        const count = types.filter(type => filters.value.types.includes(type)).length;
        if (count === 0) return false;
        return count === types.length ? true : "indeterminate";
    },

    set(types: string[], checked: boolean | "indeterminate"): void {
        if (checked === "indeterminate") return;
        const selected = new Set(filters.value.types);
        for (const type of types) {
            if (checked) selected.add(type);
            else selected.delete(type);
        }
        applyFilters({ types: [...selected] });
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
                <DropdownMenu>
                    <DropdownMenuTrigger as-child>
                        <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle" title="Filter by file type">
                            <FileType aria-hidden="true" />
                            <span>{{ fileTypes.label }}</span>
                        </Button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent side="top" align="start">
                        <DropdownMenuCheckboxItem :model-value="!filters.types.length" @select.prevent @update:model-value="applyFilters({ types: [] })">
                            <span>All File Types</span>
                        </DropdownMenuCheckboxItem>
                        <DropdownMenuCheckboxItem
                            v-for="option in options"
                            :key="option.value"
                            :model-value="fileTypes.checked(option.types)"
                            @select.prevent
                            @update:model-value="fileTypes.set(option.types, $event)">
                            <span>{{ option.label }}</span>
                        </DropdownMenuCheckboxItem>
                    </DropdownMenuContent>
                </DropdownMenu>

                <DropdownMenu>
                    <DropdownMenuTrigger as-child>
                        <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle" title="Sort by">
                            <ArrowDownWideNarrow aria-hidden="true" />
                            <span>{{ sorting.labels[filters.sortBy] }}</span>
                        </Button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent side="top" align="start">
                        <DropdownMenuRadioGroup :model-value="filters.sortBy">
                            <DropdownMenuRadioItem
                                v-for="(label, field) in sorting.labels"
                                :key="field"
                                :value="field"
                                @select="applyFilters({ sortBy: field })">
                                {{ label }}
                            </DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                </DropdownMenu>

                <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle" title="Toggle sort direction" @click.exact="applyFilters({ sortDirection: filters.sortDirection === 'asc' ? 'desc' : 'asc' })">
                    <ArrowUp v-if="filters.sortDirection === 'asc'" aria-hidden="true" />
                    <ArrowDown v-if="filters.sortDirection === 'desc'" aria-hidden="true" />
                    <span>{{ filters.sortDirection === 'asc' ? 'Ascending' : 'Descending' }}</span>
                </Button>
            </div>
        </div>

        <Slider
            size="sm"
            class="ms-auto w-28 shrink-0"
            :model-value="gridSize"
            :thumb-attrs="{ 'aria-label': 'Grid item size' }"
            :min="8"
            :max="20"
            :step="1"
            @update:model-value="gridSize = $event ?? gridSize" />
    </footer>
</template>

<style></style>
