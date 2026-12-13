import { computed, reactive, ref } from "vue";
import { sort, type SortDirection } from "workspace-packages/utilities/sort";
import type { SpaceItem } from "@/types/space";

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

        const folderField = field === "name" || field === "createdAt" || field === "size" ? field : "name";
        const sortedFolders = sort(folders, {
            direction: folderField === field ? sortDirection.value : "asc",

            by: function (item) { return item[folderField]; },
        });

        const sortedFiles = sort(present, {
            direction: sortDirection.value,

            by: function (item) { return item[field]; },
        });

        return sortedFolders.concat(sortedFiles, sort(missing, {
            by: function (item) { return item.name; },
        }));
    });

    function sortByColumn(column: keyof typeof sortLabels): void {
        sortDirection.value = sortBy.value === column && sortDirection.value === "asc" ? "desc" : "asc";
        sortBy.value = column;
    }

    return reactive({ items, types, isFiltered, sortBy, sortOptions, sortDirection, sortByColumn });
}
