<script setup lang="ts">
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Button } from "workspace-packages/ui/button";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import FileController from "@/actions/App/Http/Controllers/FileController";
import type { SelectedSpace, SpaceItem } from "@/types/space";
import { getFolderPath } from "@/lib/paragon";

defineOptions({ inheritAttrs: false });

const props = defineProps<{
    selectedSpace: SelectedSpace
    selectedFolder: SpaceItem | null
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
            const folders = props.selectedSpace.collections.flatMap(collection => collection.folders);
            const returnCollection = getFolderPath(folders, props.selectedFolder?.uid ?? null).some(folder => folder.uid === this.uid);

            this.delete(FileController.deleteMethod(this.uid).url, {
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

    <!-- This item will be removed from its current location. -->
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
                    <span class="shrink-0">Move to Trash&nbsp;</span>

                    <!-- File name -->
                    <TruncateMiddle class="min-w-0 max-w-56 w-auto" optimize>"{{ deleteFileAlertDialog.name }}"?</TruncateMiddle>
                </AlertDialogTitle>

                <AlertDialogDescription>This item will be removed from its current location.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Move to Trash -->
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
