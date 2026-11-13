<script setup lang="ts">
import { Trash2, X } from "@lucide/vue";
import { toRef } from "vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Button } from "workspace-packages/ui/button";
import FileController from "@/actions/App/Http/Controllers/FileController";

// region --- Purge Files Alert Dialog ---------------------------------------------------------------------------------
const purgeFilesAlertDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: false,
    },
    form: {
        uids: [] as string[],

        handleSubmit(): void {
            if (this.processing) return;
            if (!this.uids.length) return;

            this.submit();
        },

        submit(): void {
            this.delete(FileController.purgeMultiple().url, {
                invalidateCacheTags: ["library"],
                only: ["items", "folders"],
                showProgress: false,
                preserveScroll: true,
                preserveState: true,

                onSuccess: function () {
                    purgeFilesAlertDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});
defineExpose({
    show: purgeFilesAlertDialog.show,
    isOpen: toRef(purgeFilesAlertDialog, "isOpen"),
    processing: toRef(purgeFilesAlertDialog, "processing"),
});
// endregion
</script>

<template>
    <!-- Confirm permanent selected file deletion -->
    <AlertDialog
        :open="purgeFilesAlertDialog.isOpen"
        :dismissible="!purgeFilesAlertDialog.processing"
        :processing="purgeFilesAlertDialog.processing"
        @update:open="open => { if (!purgeFilesAlertDialog.processing) {
            purgeFilesAlertDialog.setOpen(open);
        } }">
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Permanently delete {{ purgeFilesAlertDialog.uids.length }} selected {{ purgeFilesAlertDialog.uids.length === 1 ? 'item' : 'items' }}?</AlertDialogTitle>
                <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Delete permanently -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="purgeFilesAlertDialog.handleSubmit()">

                    <!-- Delete permanently -->
                    <Button type="button" variant="destructive" size="default" :loading="purgeFilesAlertDialog.processing" title="Delete permanently" aria-label="Delete permanently">
                        <Trash2 />
                        <span>Delete permanently</span>
                    </Button>
                </AlertDialogAction>

                <!-- Cancel -->
                <AlertDialogCancel type="button" variant="outline" :disabled="purgeFilesAlertDialog.processing">
                    <X />
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>
