<script setup lang="ts">
import FileActions from "@/components/File/FileActions.vue";
import FileProperties from "@/components/File/FileProperties.vue";
import FileTags from "@/components/File/FileTags.vue";
import FileTools from "@/components/File/FileTools.vue";
import type { ViewerFile } from "@/components/Viewer/types";
import type { SpaceItem } from "@/types/space";

const props = defineProps<{
    file: ViewerFile | SpaceItem
    isTrash: boolean
}>();

const emit = defineEmits<{
    preview: [uid: string]
    rename: [uid: string]
    download: [uid: string]
    "delete-file": [uid: string]
}>();

const demoTags = [
    "Video",
    "Dance",
    "TikTok Dance",
    "Anima",
    "AI Generated",
    "Aqua",
    "Konosuba",
    "Aqua (Konosuba)",
    "Blue Hair",
    "Long Hair",
    "Blue Eyes",
    "Blue Shirt",
    "Blue Skirt",
    "White Sleeves",
    "Detached Sleeves",
    "White Thighighs",
    "Textured Wall",
    "Gradient Wall",
    "Light Wood Floor",
    "...",
];

</script>

<template>
    <div class="flex flex-col gap-4">
        <FileActions
            :file="props.file"
            @preview="emit('preview', $event)"
            :is-trash="props.isTrash"
            @rename="emit('rename', $event.uid)"
            @download="emit('download', $event.uid)"
            @delete-file="emit('delete-file', $event.uid)" />

        <FileProperties :entries="props.file.metadata ?? { Name: props.file.name }" />
        <FileTags :tags="demoTags" />
        <slot name="after-tags" :tags="demoTags" />
        <FileTools />
    </div>
</template>

<style></style>
