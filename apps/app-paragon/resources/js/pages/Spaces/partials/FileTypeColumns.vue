<script setup lang="ts">
import { Check, FileText, Film, Images, Minus, Music } from "@lucide/vue";
import { usePage } from "@inertiajs/vue3";
import { computed, reactive, useId } from "vue";
import { Checkbox } from "@/components/primitives/checkbox";
import { Label } from "@/components/primitives/label";
import type { SpaceFilterPage } from "@/types/space";

const props = defineProps<{
    selected: ReadonlySet<string>
    singleFamily?: boolean
}>();

const emit = defineEmits<{ change: [selected: Set<string>] }>();

const selection = reactive({
    page: usePage<SpaceFilterPage>(),
    id: useId(),

    toggle(keys: string[], family: string[], checked: boolean | "indeterminate"): void {
        if (checked === "indeterminate") return;

        const next = new Set(props.selected);

        if (props.singleFamily && checked) {
            for (const key of next) {
                if (!family.includes(key)) next.delete(key);
            }
        }

        for (const key of keys) {
            if (checked) {
                next.add(key);
            } else {
                next.delete(key);
            }
        }

        emit("change", next);
    },
});

const groups = computed(() => selection.page.props.config.fileTypeGroups
    .filter(function (group) { return (group.formats.length); })
    .map(function (group) {
        const keys = group.formats.map(function (format) { return (format.key); });
        const count = keys.filter(function (key) { return (props.selected.has(key)); }).length;
        const partial = count > 0 && count < keys.length;

        return {
            type: group.type,
            label: group.label,
            formats: group.formats,
            keys: keys,
            checked: partial ? "indeterminate" as const : count === keys.length,
        };
    }),
);
</script>

<template>
    <div
        v-for="group in groups"
        :key="group.type"
        class="w-40 shrink-0 grow space-y-2 p-2"
        role="group"
        :aria-label="group.label">

        <!-- File type -->
        <Label :for="`${selection.id}-family-${group.type}`"
               class="h-9 cursor-pointer rounded-md px-2 font-semibold hover:bg-accent/10"
               :class="{ 'bg-accent/15': group.checked === true, 'bg-accent/10': group.checked === 'indeterminate' }">

            <!-- File type -->
            <Checkbox :id="`${selection.id}-family-${group.type}`"
                      class="rounded-full"
                      :model-value="group.checked"
                      @update:model-value="selection.toggle(group.keys, group.keys, $event)">
                <Minus v-if="group.checked === 'indeterminate'" class="size-3" />
                <Check v-else class="size-3" />
            </Checkbox>

            <Images v-if="group.type === 'image'" class="size-4 text-green" aria-hidden="true" />
            <Film v-else-if="group.type === 'video'" class="size-4 text-blue" aria-hidden="true" />
            <Music v-else-if="group.type === 'audio'" class="size-4 text-yellow" aria-hidden="true" />
            <FileText v-else class="size-4 text-red" aria-hidden="true" />
            <span>{{ group.label }}</span>
        </Label>

        <div class="max-h-64 space-y-1 overflow-y-auto overscroll-contain" :class="{ 'h-64': !props.singleFamily }">

            <!-- File extension -->
            <Label v-for="format in group.formats"
                   :key="format.key"
                   :for="`${selection.id}-${format.key}`"
                   class="h-7 cursor-pointer rounded-md px-2 text-xs tracking-wide hover:bg-accent/10"
                   :class="props.selected.has(format.key) ? 'bg-accent/10 text-foreground' : 'text-foreground-subtle'">

                <!-- File extension -->
                <Checkbox :id="`${selection.id}-${format.key}`"
                          :model-value="props.selected.has(format.key)"
                          @update:model-value="selection.toggle([format.key], group.keys, $event)" />

                <span>{{ format.label }}</span>
            </Label>
        </div>
    </div>
</template>

<style></style>
