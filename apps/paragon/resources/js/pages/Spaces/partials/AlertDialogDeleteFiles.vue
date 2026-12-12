<script setup lang="ts">
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { Trash2, X } from "@lucide/vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Button } from "workspace-packages/ui/button";
import FileController from "@/actions/App/Http/Controllers/FileController";

defineOptions({
    inheritAttrs: false,
});

defineExpose({
    get show() { return deleteFilesAlertDialog.show; },
});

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
                invalidateCacheTags: ["space"],
                only: ["items", "selectedSpace", "selectedCollection", "selectedFolder"],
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
</script>

<template>

    <!-- The selected items will be deleted and sent to the Trash. -->
    <AlertDialog
        :open="deleteFilesAlertDialog.isOpen"
        :dismissible="!deleteFilesAlertDialog.processing"
        :processing="deleteFilesAlertDialog.processing"
        @update:open="open => { if (!deleteFilesAlertDialog.processing) {
            deleteFilesAlertDialog.setOpen(open);
        } }">
        <AlertDialogContent v-bind="$attrs">
            <AlertDialogHeader class="min-w-0">
                <AlertDialogTitle class="w-full gap-1 whitespace-nowrap">
                    <span class="shrink-0">Delete</span>

                    <!-- Selected item count -->
                    <TruncateMiddle class="min-w-0 w-fit" optimize>{{ deleteFilesAlertDialog.uids.length }} selected {{ deleteFilesAlertDialog.uids.length === 1 ? 'item' : 'items' }}?</TruncateMiddle>
                </AlertDialogTitle>

                <AlertDialogDescription>The selected items will be deleted and sent to the Trash.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Delete -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="deleteFilesAlertDialog.handleSubmit()">
                    <Button type="button" variant="destructive" size="default" :loading="deleteFilesAlertDialog.processing" title="Delete" aria-label="Delete">
                        <Trash2 />
                        <span>Delete</span>
                    </Button>
                </AlertDialogAction>

                <AlertDialogCancel type="button" :disabled="deleteFilesAlertDialog.processing">
                    <X />
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
