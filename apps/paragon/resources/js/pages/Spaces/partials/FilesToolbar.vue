<script setup lang="ts">
import { X } from "@lucide/vue";
import { computed, useTemplateRef } from "vue";
import { Button } from "workspace-packages/ui/button";
import FilesSearch from "@/pages/Spaces/partials/FilesSearch.vue";
const props = defineProps<{
    isEnabled: boolean
    search: string
    url: string
    tagSuggestions: string[]
    selectedTags: string[]
}>();
const emit = defineEmits<{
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

        <!-- Clear tags -->
        <Button v-if="props.selectedTags.length" type="button" variant="secondary" size="xs" aria-label="Clear all tags" @click.exact="emit('update:selectedTags', [])">
            <span>Clear</span>
            <X aria-hidden="true" />
        </Button>
    </div>
</template>

<style></style>
