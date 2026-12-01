<script setup lang="ts">
import FileActions from "@/components/File/FileActions.vue";
import FileProperties from "@/components/File/FileProperties.vue";
import FileTags from "@/components/File/FileTags.vue";
import FileTools from "@/components/File/FileTools.vue";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    file: Pick<SpaceItem, "uid" | "name"> & Partial<Pick<SpaceItem, "type" | "metadata">>
    isTrash: boolean
    tags: readonly string[]
}>();

const emit = defineEmits<{
    "open-file-viewer": [uid: string]
    rename: [uid: string]
    download: [uid: string]
    "delete-file": [uid: string]
}>();

</script>

<template>
    <div class="flex flex-col gap-4">
        <FileActions
            :file="props.file"
            @open-file-viewer="emit('open-file-viewer', $event)"
            :is-trash="props.isTrash"
            @rename="emit('rename', $event.uid)"
            @download="emit('download', $event.uid)"
            @delete-file="emit('delete-file', $event.uid)" />

        <FileProperties :entries="props.file.metadata ?? { Name: props.file.name }" />
        <FileTags :tags="props.tags" />
        <FileTools />
    </div>
</template>

<style></style>
