<script setup lang="ts">
import { reactive } from "vue";
import FileController from "@/actions/App/Http/Controllers/FileController";
import type { DownloadFormat } from "@/types/library";

// region --- Download File --------------------------------------------------------------------------------------------
const downloadFile = reactive({
    submit(uid: string, format: DownloadFormat): void {
        window.location.assign(FileController.download.url(uid, {
            query: {
                format: format,
            },
        }));
    },
});

defineExpose({
    submit: downloadFile.submit,
});
// endregion
</script>

<template></template>
