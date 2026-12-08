<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import FilesSearch from "@/pages/Spaces/partials/FilesSearch.vue";
const props = defineProps<{
    isEnabled: boolean
    search: string
    url: string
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

</script>

<template>
    <div v-show="props.isEnabled" class="flex shrink-0 items-center border-b border-border p-4">
        <FilesSearch ref="searchField" :search="props.search" :url="props.url" />
    </div>
</template>

<style></style>
