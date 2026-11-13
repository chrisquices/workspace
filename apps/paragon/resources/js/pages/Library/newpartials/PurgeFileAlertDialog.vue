<script setup lang="ts">
import { toRef } from "vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Button } from "workspace-packages/ui/button";
import FileController from "@/actions/App/Http/Controllers/FileController";
import FileName from "@/components/FileName.vue";

// region --- Purge File Alert Dialog ----------------------------------------------------------------------------------
const purgeFileAlertDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: false,
    },
    form: {
        uid: "",
        name: "",

        handleSubmit(): void {
            if (this.processing) return;

            this.submit();
        },

        submit(): void {
            this.delete(FileController.purge(this.uid).url, {
                invalidateCacheTags: ["library"],
                only: ["items", "folders"],
                showProgress: false,
                preserveScroll: true,
                preserveState: true,

                onSuccess: function () {
                    purgeFileAlertDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});
defineExpose({
    show: purgeFileAlertDialog.show,
    isOpen: toRef(purgeFileAlertDialog, "isOpen"),
    processing: toRef(purgeFileAlertDialog, "processing"),
});
// endregion
</script>

<template>
    <!-- Confirm permanent file deletion -->
    <AlertDialog
        :open="purgeFileAlertDialog.isOpen"
        :dismissible="!purgeFileAlertDialog.processing"
        :processing="purgeFileAlertDialog.processing"
        @update:open="open => { if (!purgeFileAlertDialog.processing) {
            purgeFileAlertDialog.setOpen(open);
        } }">
        <AlertDialogContent>
            <AlertDialogHeader class="min-w-0">
                <AlertDialogTitle class="flex min-w-0 items-center justify-center">
                    <span class="shrink-0">Delete permanently&nbsp;</span>
                    <FileName class="min-w-0 max-w-56" optimize>"{{ purgeFileAlertDialog.name }}"?</FileName>
                </AlertDialogTitle>

                <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Delete permanently -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="purgeFileAlertDialog.handleSubmit()">

                    <!-- Delete permanently -->
                    <Button type="button" variant="destructive" size="default" :loading="purgeFileAlertDialog.processing" title="Delete permanently" aria-label="Delete permanently">
                        <span>Delete permanently</span>
                    </Button>
                </AlertDialogAction>

                <!-- Cancel -->
                <AlertDialogCancel type="button" variant="primary" :disabled="purgeFileAlertDialog.processing">
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>
