<script setup lang="ts">
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Button } from "workspace-packages/ui/button";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import FileController from "@/actions/App/Http/Controllers/FileController";
import type { SelectedSpace, SpaceItem } from "@/types/space";
import { getFolderPath } from "@/lib/paragon";

const props = defineProps<{
    selectedSpace: SelectedSpace
    selectedFolder: SpaceItem | null
}>();

defineOptions({
    inheritAttrs: false,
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
            const folders = props.selectedSpace.collections.flatMap(function (collection) { return (collection.folders); });
            const uid = this.uid;
            const returnCollection = getFolderPath(folders, props.selectedFolder?.uid ?? null).some(function (folder) { return folder.uid === uid; });

            this.delete(FileController.deleteMethod(uid).url, {
                invalidateCacheTags: ["space"],
                only: returnCollection ? [] : ["items", "selectedSpace", "selectedCollection", "selectedFolder"],
                headers: returnCollection ? { "X-Space-Return-Collection": "1" } : {},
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
                        <span>Delete</span>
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
