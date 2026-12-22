import { computed, reactive, ref } from "vue";
import type { SpaceItem } from "@/pages/Spaces/space-browser";

export type SortDirection = "asc" | "desc";
const collator = new Intl.Collator(undefined, { numeric: true });

const sortLabels = {
    name: "Name",
    type: "Type",
    extension: "Extension",
    size: "Size",
    width: "Width",
    height: "Height",
    duration: "Duration",
    artist: "Artist",
    createdAt: "Created",
};

const sortOptions = Object
    .entries(sortLabels)
    .map(function ([field, label]) {
        return {
            value: field,
            label: label,
        };
    });

export function useFileFilters(source: () => readonly SpaceItem[]) {
    // null includes all types. An empty selection matches nothing.
    const types = ref<string[] | null>(null);
    const isFiltered = computed(() => types.value !== null);
    const sortDirection = ref<SortDirection>("desc");
    const sortBy = ref<keyof typeof sortLabels>("createdAt");

    const items = computed(() => {
        const selected = types.value === null ? null : new Set(types.value);
        const matches = selected ? source().filter(item => {
            if (item.type === "folder") return selected.has("folder");
            return selected.has(`extension:${item.extension?.toLowerCase()}`);
        }) : source();

        const field = sortBy.value;
        const folders: SpaceItem[] = [];
        const present: SpaceItem[] = [];
        const missing: SpaceItem[] = [];

        for (const item of matches) {
            if (item.type === "folder") {
                folders.push(item);
                continue;
            }

            const value = item[field];

            if (value == null || (typeof value === "string" && !value.trim())) {
                missing.push(item);
            } else {
                present.push(item);
            }
        }

        const order = sortDirection.value === "asc" ? 1 : -1;
        const byName = (a: SpaceItem, b: SpaceItem) => collator.compare(a.name, b.name);
        function compare(a: SpaceItem, b: SpaceItem) {
            const left = a[field];
            const right = b[field];
            return order * (typeof left === "number" && typeof right === "number"
                ? left - right : collator.compare(String(left), String(right))) || byName(a, b);
        }
        folders.sort(field === "name" || field === "createdAt" || field === "size" ? compare : byName);
        present.sort(compare);
        return folders.concat(present, missing.sort(byName));
    });

    function sortByColumn(column: keyof typeof sortLabels): void {
        sortDirection.value = sortBy.value === column && sortDirection.value === "asc" ? "desc" : "asc";
        sortBy.value = column;
    }

    return reactive({ items, types, isFiltered, sortBy, sortOptions, sortDirection, sortByColumn });
}
