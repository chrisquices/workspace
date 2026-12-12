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
    get show() { return deleteFileAlertDialog.show; },
});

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
            this.delete(FileController.deleteMethod(this.uid).url, {
                invalidateCacheTags: ["space"],
                only: ["items", "selectedSpace", "selectedCollection", "selectedFolder"],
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
</script>

<template>

    <!-- This item will be deleted and sent to the Trash. -->
    <AlertDialog
        :open="deleteFileAlertDialog.isOpen"
        :dismissible="!deleteFileAlertDialog.processing"
        :processing="deleteFileAlertDialog.processing"
        @update:open="open => { if (!deleteFileAlertDialog.processing) {
            deleteFileAlertDialog.setOpen(open);
        } }">
        <AlertDialogContent v-bind="$attrs">
            <AlertDialogHeader class="min-w-0">
                <AlertDialogTitle>
                    <span class="shrink-0">Delete&nbsp;</span>

                    <!-- File name -->
                    <TruncateMiddle class="min-w-0 max-w-56 w-auto" optimize>"{{ deleteFileAlertDialog.name }}"?</TruncateMiddle>
                </AlertDialogTitle>

                <AlertDialogDescription>This item will be deleted and sent to the Trash.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Delete -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="deleteFileAlertDialog.handleSubmit()">
                    <Button type="button" variant="destructive" size="default" :loading="deleteFileAlertDialog.processing" title="Delete" aria-label="Delete">
                        <Trash2 />
                        <span>Delete</span>
                    </Button>
                </AlertDialogAction>

                <AlertDialogCancel type="button" :disabled="deleteFileAlertDialog.processing">
                    <X />
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
