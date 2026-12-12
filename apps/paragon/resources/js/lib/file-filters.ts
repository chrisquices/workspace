import { computed, reactive, ref } from "vue";
import { sort, type SortDirection, type SortValue } from "workspace-packages/utilities/sort";

function sortValue(item: object, field: string): SortValue {
    const value: unknown = Reflect.get(item, field);
    if (typeof value === "string" || typeof value === "number" || value instanceof Date) return value;
}

function fieldLabel(field: string): string {
    if (field === "createdAt") return "Created";
    if (field === "mimeType") return "MIME Type";

    return field.replace(/([a-z0-9])([A-Z])/gu, "$1 $2").replaceAll("_", " ").replace(/^./u, letter => letter.toUpperCase());
}

export function useFileFilters<T extends { type?: string, extension?: string | null }>(source: () => readonly T[]) {
    const types = ref<string[]>([]);
    const sortDirection = ref<SortDirection>("desc");
    const selectedField = ref("createdAt");

    // Derive choices before filtering so a type change never hides the current sort field.
    const sortOptions = computed(() => {

        for (const item of source()) {
            for (const field of Object.keys(item)) {
                if (fields.has(field) || /^(?:id|uid|url)$|(?:Id|Uid|Url|Formatted)$/u.test(field)) continue;
                if (sortValue(item, field) !== undefined) fields.add(field);
            }
        }

        return Array.from(fields, field => ({ value: field, label: fieldLabel(field) }));
    });

    const sortBy = computed({
        get() {
            const options = sortOptions.value;
            if (options.some(option => option.value === selectedField.value)) return selectedField.value;
            return options.find(option => option.value === "name")?.value ?? options[0]?.value ?? "";
        },
        set(field: string) {
            selectedField.value = field;
        },
    });

    const items = computed(() => {
        const selected = new Set(types.value);
        const matches = selected.size ? source().filter(item => {
            if (item.type === "folder") return selected.has("folder");
            return selected.has(`extension:${item.extension?.toLowerCase()}`);
        }) : source();

        const field = sortBy.value;
        if (!field) return [...matches];

        return sort(matches, {
            by: item => sortValue(item, field),
            direction: sortDirection.value,
        });
    });

    return reactive({ items, types, sortBy, sortOptions, sortDirection });
}
