<script setup lang="ts">
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Button } from "workspace-packages/ui/button";
import { emptyTrash } from "@/actions/App/Http/Controllers/SpaceController";
import type { SelectedSpace } from "@/types/space";

const props = defineProps<{
    selectedSpace: SelectedSpace
}>();

const emptyTrashAlertDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        handleSubmit(): void {
            if (this.processing) return;

            this.submit();
        },

        submit(): void {
            this.delete(emptyTrash.url(props.selectedSpace.uid), {
                invalidateCacheTags: ["space"],
                only: ["items", "selectedSpace", "selectedCollection"],
                preserveScroll: true,
                preserveState: true,

                onSuccess: function () {
                    emptyTrashAlertDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

defineExpose({
    show: emptyTrashAlertDialog.show,
});
</script>

<template>

    <!-- Empty Trash? -->
    <AlertDialog
        :open="emptyTrashAlertDialog.isOpen"
        :dismissible="!emptyTrashAlertDialog.processing"
        :processing="emptyTrashAlertDialog.processing"
        @update:open="emptyTrashAlertDialog.setOpen">
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Empty Trash?</AlertDialogTitle>
                <AlertDialogDescription>All items in this space’s Trash will be permanently deleted.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Empty Trash -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="emptyTrashAlertDialog.handleSubmit()">
                    <Button type="button" variant="destructive" size="default" :loading="emptyTrashAlertDialog.processing">
                        <span>Empty Trash</span>
                    </Button>
                </AlertDialogAction>

                <AlertDialogCancel type="button" variant="outline" :disabled="emptyTrashAlertDialog.processing">
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
