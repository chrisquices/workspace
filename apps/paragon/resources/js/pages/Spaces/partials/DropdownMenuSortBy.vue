<script setup lang="ts">
import { ArrowDownWideNarrow } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import type { ListingFilters } from "@/types/space";

const props = defineProps<{
    sortBy: ListingFilters["sortBy"]
}>();

const emit = defineEmits<{
    "update:sortBy": [field: ListingFilters["sortBy"]]
}>();

const labels = {
    name: "Name",
    type: "Type",
    size: "Size",
    created_at: "Created",
};
</script>

<template>
    <!-- Sort by -->
    <DropdownMenu>
        <DropdownMenuTrigger as-child>
            <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle" title="Sort by">
                <ArrowDownWideNarrow aria-hidden="true" />
                <span class="sr-only">Sort by</span>
                <span>{{ labels[props.sortBy] }}</span>
            </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent side="top" align="start">

            <DropdownMenuRadioGroup :model-value="props.sortBy">
                <DropdownMenuRadioItem
                    v-for="(label, field) in labels"
                    :key="field"
                    :value="field"
                    @select="emit('update:sortBy', field)">
                    {{ label }}
                </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
        </DropdownMenuContent>
    </DropdownMenu>
</template>

<style></style>
