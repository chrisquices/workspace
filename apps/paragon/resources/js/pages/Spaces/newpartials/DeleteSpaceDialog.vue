<script setup lang="ts">
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { deleteMethod } from "@/actions/App/Http/Controllers/SpaceController";

// region --- Delete Space ---------------------------------------------------------------------------------------------
const deleteSpaceDialog = useInertiaHelperForm({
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
            this.delete(deleteMethod.url({uid: this.uid}), {
                invalidateCacheTags: ["space"],
                preserveState: true,
                onSuccess: function () {
                    deleteSpaceDialog.hide();
                },
                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});
// endregion

defineExpose({show: deleteSpaceDialog.show});
</script>

<template>
    <!-- Delete Space Dialog -->
    <Dialog
        :open="deleteSpaceDialog.isOpen"
        :dismissible="!deleteSpaceDialog.processing"
        :processing="deleteSpaceDialog.processing"
        @update:open="deleteSpaceDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Delete {{ deleteSpaceDialog.name }}?</DialogTitle>
                <DialogDescription>This permanently deletes the space. All its collections must be deleted first.</DialogDescription>
            </DialogHeader>

            <DialogFooter>
                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="outline" size="default" :disabled="deleteSpaceDialog.processing">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Delete Space -->
                <Button type="button" variant="destructive" size="default" :loading="deleteSpaceDialog.processing" @click="deleteSpaceDialog.handleSubmit()">
                    <span>Delete Space</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
