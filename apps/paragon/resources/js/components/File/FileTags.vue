<script setup lang="ts">
import DialogAddFileTags from "@/components/File/DialogAddFileTags.vue";
import FileTagList from "@/components/File/FileTagList.vue";
import type { FileTag, SpaceItem } from "@/types/space";

const props = defineProps<{
    selectedFile: Pick<SpaceItem, "uid" | "tags">
    onRemove?: (tag: FileTag) => void
}>();
</script>

<template>
    <div class="flex flex-col items-start gap-1.5">
        <DialogAddFileTags
            ref="dialogAddFileTags"
            :key="`dialog-add-file-tags-${props.selectedFile.uid}`"
            :uid="props.selectedFile.uid" />
        <FileTagList
            v-if="props.selectedFile.tags.length"
            ref="fileTagList"
            key="file-tag-list"
            class="w-full"
            :tags="props.selectedFile.tags"
            :on-remove="props.onRemove" />
    </div>
</template>
