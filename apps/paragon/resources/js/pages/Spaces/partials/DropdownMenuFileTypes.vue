<script setup lang="ts">
import { Files, FileText, FileType, Film, Folder, Images, Minus, Music } from "@lucide/vue";
import { computed, reactive } from "vue";
import { usePage } from "@inertiajs/vue3";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import type { SpaceFilterPage } from "@/types/space";

const props = defineProps<{
    types: string[]
}>();

const emit = defineEmits<{
    "update:types": [types: string[]]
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
const fileTypes = reactive({
    label: computed(() => {
        const remaining = new Set(props.types);

        if (!remaining.size) return "All File Types";

        const labels: string[] = [];

        for (const option of options.value) {
            if (option.types.every(function (type) { return (props.types.includes(type)); })) {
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
        const count = types.filter(function (type) { return (props.types.includes(type)); }).length;

        if (count === 0) return false;

        return count === types.length ? true : "indeterminate";
    },

    set(types: string[], checked: boolean | "indeterminate"): void {
        if (checked === "indeterminate") return;

        const selected = new Set(props.types);

        for (const type of types) {
            if (checked) {
                selected.add(type);
            } else {
                selected.delete(type);
            }
        }

        emit("update:types", [...selected]);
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
                    :model-value="!props.types.length"
                    class="h-9 rounded-md pr-7 pl-2 text-[13px] font-semibold whitespace-nowrap data-[state=checked]:bg-accent/15 [&>span:first-child]:right-2 [&>span:first-child]:left-auto"
                    @select.prevent
                    @update:model-value="emit('update:types', [])">
                    <Files class="text-foreground-subtle" aria-hidden="true" />
                    <span>All File Types</span>
                </DropdownMenuCheckboxItem>

                <!-- File type -->
                <DropdownMenuCheckboxItem
                    :model-value="fileTypes.checked(option.types)"
                    class="h-9 rounded-md pr-7 pl-2 text-[13px] font-semibold data-[state=checked]:bg-accent/15 data-[state=indeterminate]:bg-accent/10 [&>span:first-child]:right-2 [&>span:first-child]:left-auto"
                    @select.prevent
                    @update:model-value="fileTypes.set(option.types, $event)">
                    <template v-if="fileTypes.checked(option.types) === 'indeterminate'" #indicator-icon>
                        <Minus aria-hidden="true" />
                    </template>
                    <Folder v-if="option.value === 'folder'" class="text-amber-500" aria-hidden="true" />
                    <Images v-else-if="option.value === 'image'" class="text-sky-500" aria-hidden="true" />
                    <Film v-else-if="option.value === 'video'" class="text-violet-500" aria-hidden="true" />
                    <Music v-else-if="option.value === 'audio'" class="text-emerald-500" aria-hidden="true" />
                    <FileText v-else class="text-rose-500" aria-hidden="true" />
                    <span class="sr-only">File type</span>
                    <span>{{ option.label }}</span>
                </DropdownMenuCheckboxItem>

                <div v-if="option.formats.length" class="max-h-40 space-y-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
                    <!-- File extension -->
                    <DropdownMenuCheckboxItem
                        v-for="format in option.formats"
                        :key="format.key"
                        :model-value="props.types.includes(format.key)"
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

<style></style>
