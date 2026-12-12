<script setup lang="ts">
import { Trash2, X } from "@lucide/vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { deleteMethod } from "@/actions/App/Http/Controllers/CollectionController";
import type { SelectedSpace } from "@/types/space";

const props = defineProps<{
    selectedSpace: SelectedSpace
}>();

const deleteCollectionAlertDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        uid: "",
        name: "",

        handleSubmit(): void {
            if (this.processing) return;

            this.submit();
        },

        submit(): void {
            this.delete(deleteMethod.url({
                spaceUid: props.selectedSpace.uid,
                uid: this.uid,
            }), {
                invalidateCacheTags: ["space"],
                preserveState: true,

                onSuccess: function () {
                    deleteCollectionAlertDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

defineExpose({
    show: deleteCollectionAlertDialog.show,
});
</script>

<template>

    <!-- Only empty collections can be deleted. Items in Trash must also be moved or permanently deleted first. -->
    <AlertDialog
        :open="deleteCollectionAlertDialog.isOpen"
        :dismissible="!deleteCollectionAlertDialog.processing"
        :processing="deleteCollectionAlertDialog.processing"
        @update:open="deleteCollectionAlertDialog.setOpen">
        <AlertDialogContent>
            <AlertDialogHeader class="min-w-0">
                <AlertDialogTitle>
                    <span class="shrink-0">Delete&nbsp;</span>

                    <!-- Collection name -->
                    <TruncateMiddle class="min-w-0 max-w-56 w-auto" optimize>"{{ deleteCollectionAlertDialog.name }}"?</TruncateMiddle>
                </AlertDialogTitle>
                <AlertDialogDescription>Only empty collections can be deleted. Items in Trash must also be moved or permanently deleted first.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Delete Collection -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="deleteCollectionAlertDialog.handleSubmit()">
                    <Button type="button" variant="destructive" size="default" :loading="deleteCollectionAlertDialog.processing">
                        <Trash2 />
                        <span>Delete Collection</span>
                    </Button>
                </AlertDialogAction>

                <AlertDialogCancel :disabled="deleteCollectionAlertDialog.processing">
                    <X />
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
