<script setup lang="ts">
import { Files, FileText, FileType, Film, Folder, Images, Minus, Music } from "@lucide/vue";
import { computed, reactive } from "vue";
import { usePage } from "@inertiajs/vue3";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import type { SpaceFilterPage } from "@/types/space";

const props = defineProps<{
    types: string[] | null
}>();

const emit = defineEmits<{
    "update:types": [types: string[] | null]
}>();

const page = usePage<SpaceFilterPage>();
const options = computed(() => [
    {
        label: "Folders",
        types: ["folder"],
        value: "folder",
        formats: [],
    },
    ...page.props.config.fileTypeGroups
        .filter(function (group) { return (group.formats.length); })
        .map(function (group) {
            return (({
                label: group.label,
                types: group.formats.map(function (format) { return (format.key); }),
                value: group.type,
                formats: group.formats,
            }));
        }),
]);
const allTypes = computed(() => options.value.flatMap(option => option.types));
const selectedTypes = computed(() => new Set(props.types ?? allTypes.value));
const fileTypes = reactive({
    label: computed(() => {
        if (props.types === null) return "All File Types";
        if (!props.types.length) return "No File Types";

        const remaining = new Set(selectedTypes.value);

        const labels: string[] = [];

        for (const option of options.value) {
            if (option.types.every(function (type) { return (selectedTypes.value.has(type)); })) {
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
        const count = types.filter(function (type) { return (selectedTypes.value.has(type)); }).length;

        if (count === 0) return false;

        return count === types.length ? true : "indeterminate";
    },

    set(types: string[], checked: boolean | "indeterminate"): void {
        if (checked === "indeterminate") return;

        const selected = new Set(selectedTypes.value);

        for (const type of types) {
            if (checked) {
                selected.add(type);
            } else {
                selected.delete(type);
            }
        }

        emit("update:types", allTypes.value.every(type => selected.has(type)) ? null : [...selected]);
    },
});
</script>

<template>
    <!-- Filter by file type -->
    <DropdownMenu>
        <DropdownMenuTrigger as-child>
            <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle" title="Filter by file type">
                <FileType aria-hidden="true" />
                <span class="sr-only">Filter by file type</span>
                <span>{{ fileTypes.label }}</span>
            </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent side="top" align="start" class="flex max-w-[calc(100vw-1rem)] space-y-0 divide-x divide-border/60 overflow-x-auto rounded-xl p-0">
            <DropdownMenuGroup
                v-for="option in options"
                :key="option.value"
                class="w-40 shrink-0 p-2 first:w-44 first:bg-foreground/[0.025]"
                :aria-label="option.value === 'folder' ? 'General' : option.label">

                <!-- All File Types -->
                <DropdownMenuCheckboxItem
                    v-if="option.value === 'folder'"
                    :model-value="fileTypes.checked(allTypes)"
                    class="file-type-toggle h-9 cursor-pointer rounded-md text-[13px] font-semibold whitespace-nowrap data-[state=checked]:bg-accent/15 data-[state=indeterminate]:bg-accent/10"
                    @select.prevent
                    @update:model-value="fileTypes.set(allTypes, $event)">
                    <template v-if="fileTypes.checked(allTypes) === 'indeterminate'" #indicator-icon>
                        <Minus aria-hidden="true" />
                    </template>
                    <Files class="text-foreground" aria-hidden="true" />
                    <span>All File Types</span>
                </DropdownMenuCheckboxItem>

                <!-- File type -->
                <DropdownMenuCheckboxItem
                    :model-value="fileTypes.checked(option.types)"
                    class="file-type-toggle h-9 cursor-pointer rounded-md text-[13px] font-semibold data-[state=checked]:bg-accent/15 data-[state=indeterminate]:bg-accent/10"
                    @select.prevent
                    @update:model-value="fileTypes.set(option.types, $event)">
                    <template v-if="fileTypes.checked(option.types) === 'indeterminate'" #indicator-icon>
                        <Minus aria-hidden="true" />
                    </template>
                    <Folder v-if="option.value === 'folder'" class="text-foreground" aria-hidden="true" />
                    <Images v-else-if="option.value === 'image'" class="text-green" aria-hidden="true" />
                    <Film v-else-if="option.value === 'video'" class="text-blue" aria-hidden="true" />
                    <Music v-else-if="option.value === 'audio'" class="text-yellow" aria-hidden="true" />
                    <FileText v-else class="text-red" aria-hidden="true" />
                    <span class="sr-only">File type</span>
                    <span>{{ option.label }}</span>
                </DropdownMenuCheckboxItem>

                <div v-if="option.formats.length" class="h-64 space-y-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
                    <!-- File extension -->
                    <DropdownMenuCheckboxItem
                        v-for="format in option.formats"
                        :key="format.key"
                        :model-value="selectedTypes.has(format.key)"
                        class="h-7 rounded-md text-xs font-medium tracking-wide text-foreground-subtle data-[state=checked]:bg-accent/10 data-[state=checked]:text-foreground data-[highlighted]:text-foreground [&>span:first-child]:rounded-sm [&>span:first-child]:border [&>span:first-child]:border-foreground/20 [&_svg]:size-3"
                        @select.prevent
                        @update:model-value="fileTypes.set([format.key], $event)">
                        <span class="sr-only">File extension</span>
                        <span>{{ format.label }}</span>
                    </DropdownMenuCheckboxItem>
                </div>
            </DropdownMenuGroup>
        </DropdownMenuContent>
    </DropdownMenu>
</template>

<style scoped>
.file-type-toggle :deep(> span:first-child) {
    border: 1px solid color-mix(in oklch, currentColor 45%, transparent);
    border-radius: 50%;
}

.file-type-toggle[data-highlighted] :deep(> span:first-child) {
    border-color: currentColor;
}

.file-type-toggle :deep(> span:first-child svg) {
    width: 0.75rem;
    height: 0.75rem;
}
</style>
