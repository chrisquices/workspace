<script setup lang="ts">
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { update } from "@/actions/App/Http/Controllers/SpaceController";

// region --- Edit Space ------------------------------------------------------------------------------------------
const editSpaceDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        uid: "",
        name: "",
        allowed_extensions: "",

        handleSubmit(): void {
            if (this.processing) return;

            this.name = this.name.trim();
            this.transform(function (data) {
                return {
                    name: data.name,
                    allowed_extensions: Array.from(new Set(data.allowed_extensions.toLowerCase().split(/[,\s]+/).map(function (extension) {
                        return extension.replace(/^\./, "");
                    }).filter(Boolean))),
                };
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
// endregion

defineExpose({show: editSpaceDialog.show});
</script>

<template>
    <Dialog :open="editSpaceDialog.isOpen" :dismissible="!editSpaceDialog.processing" :processing="editSpaceDialog.processing" @update:open="editSpaceDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Edit Space</DialogTitle>
            </DialogHeader>
            <Form id="edit-space-form" @submit.prevent="editSpaceDialog.handleSubmit()">
                <FieldGroup>
                    <Field orientation="vertical" :data-invalid="Boolean(editSpaceDialog.errors.name)">
                        <FieldLabel for="edit-space-name">Space name</FieldLabel>
                        <FieldContent>
                            <Input id="edit-space-name" v-model="editSpaceDialog.name" type="text" required maxlength="255" :disabled="editSpaceDialog.processing" />
                            <FieldError v-if="editSpaceDialog.errors.name" :errors="[editSpaceDialog.errors.name]" />
                        </FieldContent>
                    </Field>
                    <Field orientation="vertical" :data-invalid="Boolean(editSpaceDialog.errors.allowed_extensions)">
                        <FieldLabel for="edit-space-extensions">Allowed extensions</FieldLabel>
                        <FieldContent>
                            <Input id="edit-space-extensions" v-model="editSpaceDialog.allowed_extensions" type="text" placeholder="jpg, png, pdf" :disabled="editSpaceDialog.processing" />
                            <FieldDescription>Separate extensions with commas. Leave empty to allow all supported extensions.</FieldDescription>
                            <FieldError v-if="editSpaceDialog.errors.allowed_extensions" :errors="[editSpaceDialog.errors.allowed_extensions]" />
                        </FieldContent>
                    </Field>
                </FieldGroup>
            </Form>
            <DialogFooter>
                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="outline" size="default" :disabled="editSpaceDialog.processing"><span>Cancel</span></Button>
                </DialogClose>
                <!-- Save -->
                <Button type="submit" form="edit-space-form" variant="primary" size="default" :loading="editSpaceDialog.processing" :disabled="editSpaceDialog.processing"><span>Save</span></Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
