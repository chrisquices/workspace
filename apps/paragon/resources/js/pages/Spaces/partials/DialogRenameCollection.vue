<script setup lang="ts">
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { update } from "@/actions/App/Http/Controllers/CollectionController";

const renameCollectionDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        spaceUid: "",
        uid: "",
        name: "",

        handleSubmit(): void {
            if (this.processing) return;

            this.name = this.name.trim();

            this.submit();
        },

        submit(): void {
            this.patch(update.url({
                spaceUid: this.spaceUid,
                collectionUid: this.uid,
            }), {
                invalidateCacheTags: ["space"],
                preserveState: true,

                onSuccess: function () {
                    renameCollectionDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

defineExpose({
    show(data: Pick<typeof renameCollectionDialog, "spaceUid" | "uid" | "name">): void {
        renameCollectionDialog.show(data);
    },
});
</script>

<template>

    <!-- Rename Collection Dialog -->
    <Dialog
        :open="renameCollectionDialog.isOpen"
        :dismissible="!renameCollectionDialog.processing"
        :processing="renameCollectionDialog.processing"
        @update:open="renameCollectionDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Rename Collection</DialogTitle>
            </DialogHeader>

            <Form id="rename-collection-dialog-form" @submit.prevent="renameCollectionDialog.handleSubmit()">
                <FieldGroup>

                    <!-- Collection Name -->
                    <Field orientation="vertical" :data-invalid="Boolean(renameCollectionDialog.errors.name)">
                        <FieldLabel for="rename-collection-dialog-form-name">Collection Name</FieldLabel>
                        <FieldContent>
                            <Input
                                id="rename-collection-dialog-form-name"
                                type="text"
                                v-model="renameCollectionDialog.name"
                                required
                                maxlength="255"
                                :disabled="renameCollectionDialog.processing" />

                            <FieldError v-if="renameCollectionDialog.errors.name" :errors="[renameCollectionDialog.errors.name]" />
                        </FieldContent>
                    </Field>
                </FieldGroup>
            </Form>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="secondary" size="default" :disabled="renameCollectionDialog.processing">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="rename-collection-dialog-form" variant="primary" size="default" :loading="renameCollectionDialog.processing" :disabled="renameCollectionDialog.processing">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>

<style></style>
