<script setup lang="ts">
import { ChevronDown, X } from "@lucide/vue";
import { computed, useTemplateRef } from "vue";
import { Button } from "workspace-packages/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "workspace-packages/ui/dropdown-menu";
import FilesSearch from "@/pages/Spaces/partials/FilesSearch.vue";
import type { SpaceSearchScope, SpaceSearchScopeOption } from "@/types/space";
const props = defineProps<{
    isEnabled: boolean
    scope: SpaceSearchScope
    scopes: Record<SpaceSearchScope, SpaceSearchScopeOption>
    search: string
    url: string
    tagSuggestions: string[]
    selectedTags: string[]
}>();
const emit = defineEmits<{
    "update:scope": [scope: SpaceSearchScope]
    "update:selectedTags": [tags: string[]]
}>();

// region --- Search Field ---------------------------------------------------------------------------------------------
const searchField = useTemplateRef<InstanceType<typeof FilesSearch>>("searchField");
defineExpose({
    loading: computed(function () {
        return searchField.value?.loading ?? false;
    }),
    focus(): void {
        searchField.value?.focus();
    },
    submit(query: string): void {
        searchField.value?.submit(query);
    },
});
// endregion

// region --- Selected Tags --------------------------------------------------------------------------------------------
const selectedTags = {
    remove(tag: string): void {
        emit("update:selectedTags", props.selectedTags.filter(function (selected) {
            return selected !== tag;
        }));
    },
};
// endregion

</script>

<template>
    <div v-show="props.isEnabled" class="flex shrink-0 flex-wrap items-center gap-2 p-4">

        <!-- Search scope -->
        <DropdownMenu>
            <DropdownMenuTrigger as-child>
                <Button type="button" variant="secondary" size="sm" class="min-w-28 justify-between" :aria-label="`Search scope: ${props.scopes[props.scope].label}`">
                    <span class="sr-only">Search Scope</span>
                    <span>{{ props.scopes[props.scope].label }}</span>
                    <ChevronDown aria-hidden="true" />
                </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="start" @close-auto-focus.prevent="searchField?.focus()">
                <DropdownMenuRadioGroup :model-value="props.scope">

                    <!-- Scope -->
                    <DropdownMenuRadioItem v-for="(option, scope) in props.scopes" :key="scope" :value="scope" :disabled="option.name === null" @select="emit('update:scope', scope)">
                        <span>{{ option.label }}</span>
                    </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>

        <FilesSearch
            ref="searchField"
            :is-enabled="props.isEnabled"
            :search="props.search"
            :url="props.url"
            :tag-suggestions="props.tagSuggestions"
            :selected-tags="props.selectedTags"
            @update:selected-tags="emit('update:selectedTags', $event)" />

        <!-- Remove tag -->
        <Button v-for="tag in props.selectedTags" :key="tag" type="button" variant="secondary" size="xs" :aria-label="`Remove tag ${tag}`" @click.exact="selectedTags.remove(tag)">
            <span>{{ tag }}</span>
            <X aria-hidden="true" />
        </Button>
    </div>
</template>

<style></style>
