<script setup lang="ts">
import { reactive } from "vue";
import FileController from "@/actions/App/Http/Controllers/FileController";

// region --- Download Files -------------------------------------------------------------------------------------------
const downloadFiles = reactive({
    submit(uids: string[]): void {
        if (!uids.length) return;

        window.location.assign(FileController.downloadMultiple.url({
            query: {
                uids: uids,
            },
        }));
    },
});

defineExpose({
    submit: downloadFiles.submit,
});
// endregion
</script>

<template></template>
