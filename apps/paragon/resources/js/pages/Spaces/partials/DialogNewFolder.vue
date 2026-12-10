<script setup lang="ts">
import { Button } from "workspace-packages/ui/button";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { store } from "@/actions/App/Http/Controllers/FileController";
import type { SelectedSpace, SpaceCollection, SpaceItem } from "@/types/space";

defineOptions({
    inheritAttrs: false,
});

const props = defineProps<{
    selectedSpace: SelectedSpace
    selectedCollection: SpaceCollection
    selectedFolder: SpaceItem | null
}>();

const newFolderDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        name: "",
        spaceUid: props.selectedSpace.uid,
        collectionUid: "",
        parentUid: undefined as string | null | undefined,

        handleSubmit(): void {
            if (this.processing) return;

            this.name = this.name.trim();
            this.spaceUid = props.selectedSpace.uid;
            this.collectionUid = this.collectionUid || props.selectedCollection?.uid || "";
            if (!this.collectionUid) return;

            if (this.parentUid === undefined) {
                this.parentUid = props.selectedFolder?.uid ?? null;
            }

            this.submit();
        },

        submit(): void {
            this.post(store.url(), {
                invalidateCacheTags: ["space"],

                onSuccess: function () {
                    newFolderDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

defineExpose({
    show: newFolderDialog.show,
});
</script>

<template>

    <!-- New Folder Dialog -->
    <Dialog
        :open="newFolderDialog.isOpen"
        :dismissible="!newFolderDialog.processing"
        :processing="newFolderDialog.processing"
        @update:open="newFolderDialog.setOpen">
        <DialogContent v-bind="$attrs">
            <DialogHeader>
                <DialogTitle>New Folder</DialogTitle>
            </DialogHeader>

            <Form id="new-folder-dialog-form" @submit.prevent="newFolderDialog.handleSubmit()">
                <FieldGroup>

                    <!-- Folder Name -->
                    <Field orientation="vertical" :data-invalid="Boolean(newFolderDialog.errors.name)">
                        <FieldLabel for="new-folder-dialog-form-name">Folder Name</FieldLabel>
                        <FieldContent>
                            <Input
                                id="new-folder-dialog-form-name"
                                type="text"
                                v-model="newFolderDialog.name"
                                required
                                maxlength="255"
                                :disabled="newFolderDialog.processing" />

                            <FieldError v-if="newFolderDialog.errors.name" :errors="[newFolderDialog.errors.name]" />
                        </FieldContent>
                    </Field>
                </FieldGroup>
            </Form>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="outline" size="default" :disabled="newFolderDialog.processing" title="Cancel" aria-label="Cancel">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="new-folder-dialog-form" variant="primary" size="default" :loading="newFolderDialog.processing" :disabled="newFolderDialog.processing" title="Save" aria-label="Save">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>

<style></style>
