<script setup lang="ts">
import { Trash2, X } from "@lucide/vue";
import { toRef } from "vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Button } from "workspace-packages/ui/button";
import FileController from "@/actions/App/Http/Controllers/FileController";

// region --- Delete Files Dialog --------------------------------------------------------------------------------------
const deleteFilesAlertDialog = useInertiaHelperForm({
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
            this.delete(FileController.deleteMultiple().url, {
                invalidateCacheTags: ["library"],
                only: ["items", "folders"],
                showProgress: false,
                preserveScroll: true,
                preserveState: true,

                onSuccess: function () {
                    deleteFilesAlertDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});
defineExpose({
    show: deleteFilesAlertDialog.show,
    isOpen: toRef(deleteFilesAlertDialog, "isOpen"),
    processing: toRef(deleteFilesAlertDialog, "processing"),
});
// endregion
</script>

<template>
    <!-- Confirm selected file deletion -->
    <AlertDialog
        :open="deleteFilesAlertDialog.isOpen"
        :dismissible="!deleteFilesAlertDialog.processing"
        :processing="deleteFilesAlertDialog.processing"
        @update:open="open => { if (!deleteFilesAlertDialog.processing) {
            deleteFilesAlertDialog.setOpen(open);
        } }">
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Move {{ deleteFilesAlertDialog.uids.length }} selected {{ deleteFilesAlertDialog.uids.length === 1 ? 'item' : 'items' }} to Trash?</AlertDialogTitle>
                <AlertDialogDescription>You can restore these items from Trash.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Move to Trash -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="deleteFilesAlertDialog.handleSubmit()">

                    <!-- Move to Trash -->
                    <Button type="button" variant="destructive" size="default" :loading="deleteFilesAlertDialog.processing" title="Move to Trash" aria-label="Move to Trash">
                        <Trash2 />
                        <span>Move to Trash</span>
                    </Button>
                </AlertDialogAction>

                <!-- Cancel -->
                <AlertDialogCancel type="button" variant="outline" :disabled="deleteFilesAlertDialog.processing">
                    <X />
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>
