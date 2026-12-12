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
    get show() { return deleteFilesPermanentlyAlertDialog.show; },
});

const deleteFilesPermanentlyAlertDialog = useInertiaHelperForm({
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
            this.delete(FileController.deleteMultiplePermanently().url, {
                invalidateCacheTags: ["space"],
                only: ["items", "selectedSpace"],
                showProgress: false,
                preserveScroll: true,
                preserveState: true,

                onSuccess: function () {
                    deleteFilesPermanentlyAlertDialog.hide();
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
        :open="deleteFilesPermanentlyAlertDialog.isOpen"
        :dismissible="!deleteFilesPermanentlyAlertDialog.processing"
        :processing="deleteFilesPermanentlyAlertDialog.processing"
        @update:open="open => { if (!deleteFilesPermanentlyAlertDialog.processing) {
            deleteFilesPermanentlyAlertDialog.setOpen(open);
        } }">
        <AlertDialogContent v-bind="$attrs">
            <AlertDialogHeader class="min-w-0">
                <AlertDialogTitle class="w-full gap-1 whitespace-nowrap">
                    <span class="shrink-0">Permanently delete</span>

                    <!-- Selected item count -->
                    <TruncateMiddle class="min-w-0 w-fit" optimize>{{ deleteFilesPermanentlyAlertDialog.uids.length }} selected {{ deleteFilesPermanentlyAlertDialog.uids.length === 1 ? 'item' : 'items' }}?</TruncateMiddle>
                </AlertDialogTitle>

                <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Delete Permanently -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="deleteFilesPermanentlyAlertDialog.handleSubmit()">
                    <Button type="button" variant="destructive" size="default" :loading="deleteFilesPermanentlyAlertDialog.processing" title="Delete Permanently" aria-label="Delete Permanently">
                        <Trash2 />
                        <span>Delete Permanently</span>
                    </Button>
                </AlertDialogAction>

                <AlertDialogCancel type="button" :disabled="deleteFilesPermanentlyAlertDialog.processing">
                    <X />
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
