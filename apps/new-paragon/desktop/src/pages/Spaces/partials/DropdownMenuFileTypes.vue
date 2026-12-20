<script setup lang="ts">
import { Check, Files, FileType, Folder, Minus } from "@lucide/vue";
import { computed, reactive, useId } from "vue";
import { usePage } from "@inertiajs/vue3";
import { Button } from "@/components/primitives/button";
import { Checkbox } from "@/components/primitives/checkbox";
import { Label } from "@/components/primitives/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/primitives/popover";
import FileTypeColumns from "@/pages/Spaces/partials/FileTypeColumns.vue";
import type { SpaceFilterPage } from "@/types/space";

const props = defineProps<{
    types: string[] | null
}>();

const emit = defineEmits<{
    "update:types": [types: string[] | null]
}>();

const selection = reactive({
    page: usePage<SpaceFilterPage>(),
    id: useId(),

    update(next: Set<string>): void {
        emit("update:types", allTypes.value.every(function (key) { return (next.has(key)); }) ? null : [...next]);
    },

    toggleFolders(enabled: boolean): void {
        const next = new Set(selected.value);

        if (enabled) {
            next.add("folder");
        } else {
            next.delete("folder");
        }

        selection.update(next);
    },
});

const groups = computed(() => selection.page.props.config.fileTypeGroups.filter(function (group) { return (group.formats.length); }));
const allTypes = computed(() => ["folder", ...groups.value.flatMap(function (group) { return (group.formats.map(function (format) { return (format.key); })); })]);
const selected = computed(() => new Set(props.types ?? allTypes.value));
const checked = computed(() => {
    if (props.types === null) return true;

    return props.types.length ? "indeterminate" : false;
});
const label = computed(() => {
    if (props.types === null) return "All File Types";
    if (!props.types.length) return "No File Types";

    const remaining = new Set(selected.value);
    const labels: string[] = [];

    if (remaining.delete("folder")) labels.push("Folders");

    for (const group of groups.value) {
        if (group.formats.every(function (format) { return (remaining.has(format.key)); })) {
            labels.push(group.label);

            for (const format of group.formats) remaining.delete(format.key);
        }
    }

    return [
        ...labels,
        ...Array.from(
            remaining,
            function (key) {
                return (key
                    .replace(/^extension:/u, "")
                    .toUpperCase());
            },
        ),
    ].join(", ");
});
</script>

<template>

    <!-- Filter by File Type -->
    <Popover>
        <PopoverTrigger as-child>

            <!-- Filter by File Type -->
            <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle" title="Filter by File Type">
                <FileType aria-hidden="true" />
                <span class="sr-only">Filter by File Type</span>
                <span>{{ label }}</span>
            </Button>
        </PopoverTrigger>

        <PopoverContent side="top" align="start" class="flex w-max max-w-[calc(100vw-1rem)] space-y-0 divide-x divide-border/60 overflow-x-auto rounded-xl p-0" aria-label="Filter by file type">
            <div class="w-44 shrink-0 space-y-2 bg-foreground/[0.025] p-2" role="group" aria-label="General">

                <!-- All File Types -->
                <Label :for="`${selection.id}-all`"
                       class="h-9 cursor-pointer rounded-md px-2 font-semibold whitespace-nowrap hover:bg-accent/10"
                       :class="{ 'bg-accent/15': checked === true, 'bg-accent/10': checked === 'indeterminate' }">

                    <!-- All File Types -->
                    <Checkbox :id="`${selection.id}-all`"
                              class="rounded-full"
                              :model-value="checked"
                              @update:model-value="emit('update:types', $event ? null : [])">
                        <Minus v-if="checked === 'indeterminate'" class="size-3" />
                        <Check v-else class="size-3" />
                    </Checkbox>

                    <Files class="size-4" aria-hidden="true" />
                    <span>All File Types</span>
                </Label>

                <!-- Folders -->
                <Label :for="`${selection.id}-folders`"
                       class="h-9 cursor-pointer rounded-md px-2 font-semibold hover:bg-accent/10"
                       :class="{ 'bg-accent/15': selected.has('folder') }">

                    <!-- Folders -->
                    <Checkbox :id="`${selection.id}-folders`" class="rounded-full" :model-value="selected.has('folder')" @update:model-value="selection.toggleFolders($event === true)" />

                    <Folder class="size-4" aria-hidden="true" />
                    <span>Folders</span>
                </Label>
            </div>

            <FileTypeColumns
                ref="fileTypeColumns"
                key="file-type-columns"
                :selected="selected"
                @change="selection.update" />
        </PopoverContent>
    </Popover>
</template>

<style></style>
