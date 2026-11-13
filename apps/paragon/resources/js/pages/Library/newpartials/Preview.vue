<script setup lang="ts">
import { onBeforeUnmount, reactive, toRef } from "vue";
import { usePreview } from "@/components/Preview";
import type { PreviewFile } from "@/components/Preview";
import type { LibraryItem } from "@/types/library";

const props = defineProps<{
    items?: LibraryItem[];
}>();

// region --- File Preview ---------------------------------------------------------------------------------------------
const filePreview = reactive({
    viewer: usePreview(),

    open(uid: string): void {
        filePreview.viewer.open(function () {
            return (props.items ?? []).filter(function (item): item is LibraryItem & PreviewFile {
                return item.type !== "folder";
            });
        }, uid);
    },
});

onBeforeUnmount(function () {
    filePreview.viewer.close();
});
defineExpose({
    open: filePreview.open,
    isOpen: toRef(filePreview.viewer, "isOpen"),
});
// endregion
</script>

<template></template>
