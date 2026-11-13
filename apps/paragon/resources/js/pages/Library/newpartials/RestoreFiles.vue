<script setup lang="ts">
import { toRef } from "vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import FileController from "@/actions/App/Http/Controllers/FileController";

const restoreFiles = useInertiaHelperForm({
    config: {
        openable: false,
        minimumLoading: false,
    },
    form: {
        uids: [] as string[],

        handleSubmit(uids: string[]): void {
            if (this.processing) return;
            if (!uids.length) return;

            this.uids = [...uids];

            this.submit();
        },

        submit(): void {
            this.patch(FileController.restoreMultiple().url, {
                invalidateCacheTags: ["library"],
                only: ["items", "folders"],
                showProgress: false,
                preserveScroll: true,

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

defineExpose({
    handleSubmit: restoreFiles.handleSubmit,
    processing: toRef(restoreFiles, "processing"),
});
</script>

<template></template>
