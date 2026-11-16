<script setup lang="ts">
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { deleteMethod } from "@/actions/App/Http/Controllers/CollectionController";

const props = defineProps<{
    spaceUid: string
}>();

// region --- Delete Collection ----------------------------------------------------------------------------------------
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
                spaceUid: props.spaceUid,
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

// endregion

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
            <AlertDialogHeader>
                <AlertDialogTitle>Delete {{ deleteCollectionAlertDialog.name }}?</AlertDialogTitle>
                <AlertDialogDescription>Only empty collections can be deleted. Items in Trash must also be moved or permanently deleted first.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Delete Collection -->
                <AlertDialogAction as-child @click.prevent="deleteCollectionAlertDialog.handleSubmit()">
                    <Button type="button" variant="destructive" size="default" :loading="deleteCollectionAlertDialog.processing">
                        <span>Delete Collection</span>
                    </Button>
                </AlertDialogAction>

                <AlertDialogCancel :disabled="deleteCollectionAlertDialog.processing">Cancel</AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
