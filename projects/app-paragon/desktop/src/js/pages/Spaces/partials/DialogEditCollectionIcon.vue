<script setup lang="ts">
import { RotateCcw } from "@lucide/vue";
import { reactive } from "vue";
import { editLibrary } from "@/lib/bridge";
import { Button } from "@/components/primitives/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/primitives/dialog";
import { IconPicker } from "lib-strata/ui/blocks/icon-picker";

const editCollectionIconDialog = reactive({
    uid: "",
    icon: null as string | null,
    isOpen: false,
    processing: false,
    error: "",

    setOpen(open: boolean) {
        if (!editCollectionIconDialog.processing) {
            editCollectionIconDialog.isOpen = open;
        }
    },

    async submit(icon: string | null = null) {
        const dialog = editCollectionIconDialog;

        if (dialog.processing) return;

        dialog.processing = true;
        dialog.error = "";
        try {
            await editLibrary({
                icon: {
                    uid: dialog.uid,
                    icon: icon,
                },
            });

            dialog.isOpen = false;
        } catch (error) {
            dialog.error = error instanceof Error ? error.message : String(error);
        } finally {
            dialog.processing = false;
        }
    },
});

defineExpose({
    show(uid: string, icon: string | null): void {
        Object.assign(editCollectionIconDialog, {
            uid: uid,
            icon: icon,
            isOpen: true,
            error: "",
        });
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

            <p v-if="editCollectionIconDialog.error" role="alert">{{ editCollectionIconDialog.error }}</p>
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
