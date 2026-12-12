<script setup lang="ts">
import { Trash2, X } from "@lucide/vue";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Button } from "workspace-packages/ui/button";
import FileController from "@/actions/App/Http/Controllers/FileController";

defineOptions({
    inheritAttrs: false,
});

defineExpose({
    get show() { return deleteFilePermanentlyAlertDialog.show; },
});

const deleteFilePermanentlyAlertDialog = useInertiaHelperForm({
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
            this.delete(FileController.deletePermanently(this.uid).url, {
                invalidateCacheTags: ["space"],
                only: ["items", "selectedSpace"],
                showProgress: false,
                preserveScroll: true,
                preserveState: true,

                onSuccess: function () {
                    deleteFilePermanentlyAlertDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});
</script>

<template>

    <!-- This action cannot be undone. -->
    <AlertDialog
        :open="deleteFilePermanentlyAlertDialog.isOpen"
        :dismissible="!deleteFilePermanentlyAlertDialog.processing"
        :processing="deleteFilePermanentlyAlertDialog.processing"
        @update:open="open => { if (!deleteFilePermanentlyAlertDialog.processing) {
            deleteFilePermanentlyAlertDialog.setOpen(open);
        } }">
        <AlertDialogContent v-bind="$attrs">
            <AlertDialogHeader class="min-w-0">
                <AlertDialogTitle class="flex min-w-0 items-center justify-center">
                    <span class="shrink-0">Delete permanently&nbsp;</span>

                    <!-- File name -->
                    <TruncateMiddle class="min-w-0 max-w-56" optimize>"{{ deleteFilePermanentlyAlertDialog.name }}"?</TruncateMiddle>
                </AlertDialogTitle>

                <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Delete Permanently -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="deleteFilePermanentlyAlertDialog.handleSubmit()">
                    <Button type="button" variant="destructive" size="default" :loading="deleteFilePermanentlyAlertDialog.processing" title="Delete Permanently" aria-label="Delete Permanently">
                        <Trash2 />
                        <span>Delete Permanently</span>
                    </Button>
                </AlertDialogAction>

                <AlertDialogCancel type="button" :disabled="deleteFilePermanentlyAlertDialog.processing">
                    <X />
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
