<script setup lang="ts">
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { update } from "@/actions/App/Http/Controllers/SpaceController";

const editSpaceDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        uid: "",
        name: "",

        handleSubmit(): void {
            if (this.processing) return;

            this.name = this.name.trim();

            this.transform(function ({ name }) {
                return (({
                    name: name,
                }));
            });
            this.submit();
        },

        submit(): void {
            this.patch(update.url(this.uid), {
                invalidateCacheTags: ["space"],
                preserveState: true,

                onSuccess: function () {
                    editSpaceDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

defineExpose({
    show: editSpaceDialog.show,
});
</script>

<template>

    <!-- Edit Space Dialog -->
    <Dialog
        :open="editSpaceDialog.isOpen"
        :dismissible="!editSpaceDialog.processing"
        :processing="editSpaceDialog.processing"
        @update:open="editSpaceDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Edit Space</DialogTitle>
            </DialogHeader>

            <Form id="edit-space-dialog-form" @submit.prevent="editSpaceDialog.handleSubmit()">
                <FieldGroup>

                    <!-- Space name -->
                    <Field orientation="vertical" :data-invalid="Boolean(editSpaceDialog.errors.name)">
                        <FieldLabel for="edit-space-dialog-form-name">Space name</FieldLabel>
                        <FieldContent>
                            <Input
                                id="edit-space-dialog-form-name"
                                type="text"
                                v-model="editSpaceDialog.name"
                                required
                                maxlength="255"
                                :disabled="editSpaceDialog.processing" />

                            <FieldError v-if="editSpaceDialog.errors.name" :errors="[editSpaceDialog.errors.name]" />
                        </FieldContent>
                    </Field>
                </FieldGroup>
            </Form>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="secondary" size="default" :disabled="editSpaceDialog.processing">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="edit-space-dialog-form" variant="primary" size="default" :loading="editSpaceDialog.processing" :disabled="editSpaceDialog.processing">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>

<style></style>
