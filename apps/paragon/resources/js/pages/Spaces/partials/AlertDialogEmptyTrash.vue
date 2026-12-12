<script setup lang="ts">
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { Trash2, X } from "@lucide/vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Button } from "workspace-packages/ui/button";
import { emptyTrash } from "@/actions/App/Http/Controllers/SpaceController";
import type { SelectedSpace } from "@/types/space";

const props = defineProps<{
    selectedSpace: SelectedSpace
}>();

const deleteTrashedItemsAlertDialog = useInertiaHelperForm({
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
                    deleteTrashedItemsAlertDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

defineExpose({
    show: deleteTrashedItemsAlertDialog.show,
});
</script>

<template>

    <!-- Empty Trash? -->
    <AlertDialog
        :open="deleteTrashedItemsAlertDialog.isOpen"
        :dismissible="!deleteTrashedItemsAlertDialog.processing"
        :processing="deleteTrashedItemsAlertDialog.processing"
        @update:open="deleteTrashedItemsAlertDialog.setOpen">
        <AlertDialogContent>
            <AlertDialogHeader class="min-w-0">
                <AlertDialogTitle>

                    <!-- Empty Trash? -->
                    <TruncateMiddle class="min-w-0 max-w-full w-auto" optimize>Empty Trash?</TruncateMiddle>
                </AlertDialogTitle>

                <AlertDialogDescription>All items in this space’s Trash will be permanently deleted.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Empty Trash -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="deleteTrashedItemsAlertDialog.handleSubmit()">
                    <Button type="button" variant="destructive" size="default" :loading="deleteTrashedItemsAlertDialog.processing">
                        <Trash2 />
                        <span>Empty Trash</span>
                    </Button>
                </AlertDialogAction>

                <AlertDialogCancel type="button" :disabled="deleteTrashedItemsAlertDialog.processing">
                    <X />
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
