<script setup lang="ts">
import { RotateCcw } from "@lucide/vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { IconPicker } from "workspace-packages/ui/icon-picker";
import { update } from "@/actions/App/Http/Controllers/CollectionController";

const editCollectionIconDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: false,
    },
    form: {
        spaceUid: "",
        uid: "",
        icon: null as string | null,

        submit(icon: string | null = null): void {
            if (this.processing) return;

            this.transform(function () {
                return (({
                    icon: icon,
                }));
            });

            this.patch(update.url({
                spaceUid: this.spaceUid,
                collectionUid: this.uid,
            }), {
                only: ["spaces", "selectedSpace", "selectedCollection"],
                invalidateCacheTags: ["space"],
                preserveState: true,
                preserveScroll: true,

                onSuccess: function () {
                    editCollectionIconDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

defineExpose({
    show(data: Pick<typeof editCollectionIconDialog, "spaceUid" | "uid" | "icon">): void {
        editCollectionIconDialog.show(data);
    },
});
</script>

<template>

    <!-- Edit Collection Icon Dialog -->
    <Dialog
        :open="editCollectionIconDialog.isOpen"
        :dismissible="!editCollectionIconDialog.processing"
        :processing="editCollectionIconDialog.processing"
        @update:open="editCollectionIconDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Edit Icon</DialogTitle>
            </DialogHeader>

            <IconPicker
                :model-value="editCollectionIconDialog.icon"
                :inert="editCollectionIconDialog.processing"
                @update:model-value="editCollectionIconDialog.submit" />

            <DialogFooter>

                <!-- Reset to Default -->
                <Button type="button" variant="secondary" size="default" :disabled="!editCollectionIconDialog.icon || editCollectionIconDialog.processing" @click.exact="editCollectionIconDialog.submit()">
                    <RotateCcw aria-hidden="true" />
                    <span>Reset to Default</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>

<style></style>
