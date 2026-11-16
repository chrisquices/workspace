<script setup lang="ts">
import { toRef } from "vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Button } from "workspace-packages/ui/button";
import FileController from "@/actions/App/Http/Controllers/FileController";
import FileName from "@/components/FileName.vue";
import type { SpaceFolder, SpaceItem } from "@/types/space";
import { getFolderPath } from "@/lib/paragon";

const props = defineProps<{
    folders: SpaceFolder[]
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
            const returnCollection = getFolderPath(props.folders, props.selectedFolder?.uid ?? null).some(function (folder) { return folder.uid === deleteFileAlertDialog.uid; });

            this.delete(FileController.deleteMethod(this.uid).url, {
                invalidateCacheTags: ["space"],
                only: returnCollection ? [] : ["items", "folders", "collections", "selectedCollection"],
                headers: returnCollection
                    ? {
                            "X-Space-Return-Collection": "1",
                        }
                    : {},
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

    <!-- You can restore this item from Trash. -->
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
