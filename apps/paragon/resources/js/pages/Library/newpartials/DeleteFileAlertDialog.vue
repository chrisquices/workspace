<script setup lang="ts">
import { toRef } from "vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Button } from "workspace-packages/ui/button";
import FileController from "@/actions/App/Http/Controllers/FileController";
import FileName from "@/components/FileName.vue";
import type { LibraryFolder } from "@/types/library";

const props = defineProps<{
    selectedFolder: LibraryFolder[];
}>();

const deleteFileAlertDialog = useInertiaHelperForm({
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
            const returnHome = props.selectedFolder.some(function (folder) { return folder.uid === deleteFileAlertDialog.uid; });
            this.delete(FileController.deleteMethod(this.uid).url, {
                invalidateCacheTags: ["library"],
                only: returnHome ? [] : ["items", "folders"],
                headers: returnHome ? {"X-Library-Return-Home": "1"} : {},
                showProgress: false,
                preserveScroll: true,
                preserveState: true,

                onSuccess: function () {
                    deleteFileAlertDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

defineExpose({
    show: deleteFileAlertDialog.show,
    isOpen: toRef(deleteFileAlertDialog, "isOpen"),
    processing: toRef(deleteFileAlertDialog, "processing"),
});
</script>

<template>

    <AlertDialog
        :open="deleteFileAlertDialog.isOpen"
        :dismissible="!deleteFileAlertDialog.processing"
        :processing="deleteFileAlertDialog.processing"
        @update:open="open => { if (!deleteFileAlertDialog.processing) {
            deleteFileAlertDialog.setOpen(open);
        } }">
        <AlertDialogContent>
            <AlertDialogHeader class="min-w-0">
                <AlertDialogTitle class="flex min-w-0 items-center justify-center">
                    <span class="shrink-0">Move to Trash&nbsp;</span>
                    <FileName class="min-w-0 max-w-56" optimize>"{{ deleteFileAlertDialog.name }}"?</FileName>
                </AlertDialogTitle>

                <AlertDialogDescription>You can restore this item from Trash.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <AlertDialogAction as-child variant="destructive" @click.prevent="deleteFileAlertDialog.handleSubmit()">
                    <Button type="button" variant="destructive" size="default" :loading="deleteFileAlertDialog.processing" title="Move to Trash" aria-label="Move to Trash">
                        <span>Move to Trash</span>
                    </Button>
                </AlertDialogAction>

                <AlertDialogCancel type="button" variant="primary" :disabled="deleteFileAlertDialog.processing">
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
