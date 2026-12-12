<script setup lang="ts">
import { Trash2, X } from "@lucide/vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "workspace-packages/ui/alert-dialog";
import { Button } from "workspace-packages/ui/button";
import { TruncateMiddle } from "workspace-packages/ui/truncate-middle";
import { deleteMethod } from "@/actions/App/Http/Controllers/SpaceController";

const deleteSpaceAlertDialog = useInertiaHelperForm({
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
            this.delete(deleteMethod.url(this.uid), {
                invalidateCacheTags: ["space"],
                preserveState: true,

                onSuccess: function () {
                    deleteSpaceAlertDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

defineExpose({
    show(data: Pick<typeof deleteSpaceAlertDialog, "uid" | "name">): void {
        deleteSpaceAlertDialog.show(data);
    },
});
</script>

<template>

    <!-- This permanently deletes the space. All its collections must be deleted first. -->
    <AlertDialog
        :open="deleteSpaceAlertDialog.isOpen"
        :dismissible="!deleteSpaceAlertDialog.processing"
        :processing="deleteSpaceAlertDialog.processing"
        @update:open="deleteSpaceAlertDialog.setOpen">
        <AlertDialogContent>
            <AlertDialogHeader class="min-w-0">
                <AlertDialogTitle class="w-full gap-1 whitespace-nowrap">
                    <span class="shrink-0">Delete</span>

                    <!-- Space name -->
                    <TruncateMiddle class="min-w-0 w-fit" optimize>"{{ deleteSpaceAlertDialog.name }}"?</TruncateMiddle>
                </AlertDialogTitle>

                <AlertDialogDescription>This permanently deletes the space. All its collections must be deleted first.</AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter>

                <!-- Delete Space -->
                <AlertDialogAction as-child variant="destructive" @click.prevent="deleteSpaceAlertDialog.handleSubmit()">
                    <Button type="button" variant="destructive" size="default" :loading="deleteSpaceAlertDialog.processing" title="Delete Space" aria-label="Delete Space">
                        <Trash2 />
                        <span>Delete Space</span>
                    </Button>
                </AlertDialogAction>

                <AlertDialogCancel type="button" :disabled="deleteSpaceAlertDialog.processing">
                    <X />
                    Cancel
                </AlertDialogCancel>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

<style></style>
