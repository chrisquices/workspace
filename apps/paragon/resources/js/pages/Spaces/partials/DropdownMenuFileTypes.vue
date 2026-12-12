<script setup lang="ts">
import { Check, Files, FileType, Folder, Minus } from "@lucide/vue";
import { computed } from "vue";
import { usePage } from "@inertiajs/vue3";
import { Button } from "workspace-packages/ui/button";
import { Checkbox } from "workspace-packages/ui/checkbox";
import { Label } from "workspace-packages/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "workspace-packages/ui/popover";
import FileTypeColumns from "@/pages/Spaces/partials/FileTypeColumns.vue";
import type { SpaceFilterPage } from "@/types/space";

const props = defineProps<{
    types: string[] | null
}>();

const emit = defineEmits<{
    "update:types": [types: string[] | null]
}>();

const page = usePage<SpaceFilterPage>();
const groups = computed(() => page.props.config.fileTypeGroups.filter(group => group.formats.length));
const allTypes = computed(() => ["folder", ...groups.value.flatMap(group => group.formats.map(format => format.key))]);
const selected = computed(() => new Set(props.types ?? allTypes.value));
const checked = computed(() => props.types === null ? true : props.types.length ? "indeterminate" : false);
const label = computed(() => {
    if (props.types === null) return "All File Types";
    if (!props.types.length) return "No File Types";

    const remaining = new Set(selected.value);
    const labels: string[] = [];
    if (remaining.delete("folder")) labels.push("Folders");

    for (const group of groups.value) {
        if (group.formats.every(format => remaining.has(format.key))) {
            labels.push(group.label);
            for (const format of group.formats) remaining.delete(format.key);
        }
    }

    return [...labels, ...Array.from(remaining, key => key.replace(/^extension:/u, "").toUpperCase())].join(", ");
});

function update(next: Set<string>): void {
    emit("update:types", allTypes.value.every(key => next.has(key)) ? null : [...next]);
}

function toggleFolders(enabled: boolean): void {
    const next = new Set(selected.value);
    if (enabled) next.add("folder");
    else next.delete("folder");
    update(next);
}
</script>

<template>
    <!-- Filter by file type -->
    <Popover>
        <PopoverTrigger as-child>
            <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle" title="Filter by file type">
                <FileType aria-hidden="true" />
                <span class="sr-only">Filter by file type</span>
                <span>{{ label }}</span>
            </Button>
        </PopoverTrigger>

        <PopoverContent side="top" align="start" aria-label="Filter by file type" class="flex w-max max-w-[calc(100vw-1rem)] space-y-0 divide-x divide-border/60 overflow-x-auto rounded-xl p-0">
            <div role="group" class="w-44 shrink-0 space-y-2 bg-foreground/[0.025] p-2" aria-label="General">

                <!-- All File Types -->
                <Label
                    class="h-9 cursor-pointer rounded-md px-2 font-semibold whitespace-nowrap hover:bg-accent/10"
                    :class="{ 'bg-accent/15': checked === true, 'bg-accent/10': checked === 'indeterminate' }">
                    <Checkbox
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
                <Label
                    class="h-9 cursor-pointer rounded-md px-2 font-semibold hover:bg-accent/10"
                    :class="{ 'bg-accent/15': selected.has('folder') }">
                    <Checkbox class="rounded-full" :model-value="selected.has('folder')" @update:model-value="toggleFolders($event === true)" />
                    <Folder class="size-4" aria-hidden="true" />
                    <span>Folders</span>
                </Label>
            </div>

            <FileTypeColumns ref="fileTypeColumns" key="file-type-columns" :selected="selected" @change="update" />
        </PopoverContent>
    </Popover>
</template>
