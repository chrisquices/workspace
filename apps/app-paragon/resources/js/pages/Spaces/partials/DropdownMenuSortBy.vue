<script setup lang="ts">
import { ArrowDownWideNarrow } from "@lucide/vue";
import { Button } from "@/components/primitives/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/primitives/dropdown-menu";

const props = defineProps<{
    sortBy: string
    options: { value: string, label: string }[]
}>();

const emit = defineEmits<{
    "update:sortBy": [field: string]
}>();
</script>

<template>

    <!-- Sort By -->
    <DropdownMenu>
        <DropdownMenuTrigger as-child>
            <Button type="button" variant="ghost" variant-on-hover="ghost" size="xs" class="rounded-full text-foreground-subtle" :disabled="!props.options.length" title="Sort By">
                <ArrowDownWideNarrow aria-hidden="true" />
                <span class="sr-only">Sort By</span>
                <span>{{ props.options.find(option => option.value === props.sortBy)?.label ?? 'Sort by' }}</span>
            </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent side="top" align="start">

            <DropdownMenuRadioGroup :model-value="props.sortBy">
                <DropdownMenuRadioItem
                    v-for="option in props.options"
                    :key="option.value"
                    :value="option.value"
                    @select="emit('update:sortBy', option.value)">
                    {{ option.label }}
                </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
        </DropdownMenuContent>
    </DropdownMenu>
</template>

<style></style>
