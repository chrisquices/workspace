<script setup lang="ts">
import { FileType } from "@lucide/vue";
import { computed, reactive } from "vue";
import { usePage } from "@inertiajs/vue3";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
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
    },
    ...page.props.config.fileTypeGroups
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

        <DropdownMenuContent side="top" align="start">

            <!-- All File Types -->
            <DropdownMenuCheckboxItem :model-value="!props.types.length" @select.prevent @update:model-value="emit('update:types', [])">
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
</template>

<style></style>
