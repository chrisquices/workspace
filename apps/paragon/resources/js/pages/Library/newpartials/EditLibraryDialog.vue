<script setup lang="ts">
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { update } from "@/actions/App/Http/Controllers/LibraryController";

// region --- Edit Library ------------------------------------------------------------------------------------------
const editLibraryDialog = useInertiaHelperForm({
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
                invalidateCacheTags: ["library"],
                preserveState: true,
                onSuccess: function () {
                    editLibraryDialog.hide();
                },
                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});
// endregion

defineExpose({show: editLibraryDialog.show});
</script>

<template>
    <Dialog :open="editLibraryDialog.isOpen" :dismissible="!editLibraryDialog.processing" :processing="editLibraryDialog.processing" @update:open="editLibraryDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Edit Library</DialogTitle>
            </DialogHeader>
            <Form id="edit-library-form" @submit.prevent="editLibraryDialog.handleSubmit()">
                <FieldGroup>
                    <Field orientation="vertical" :data-invalid="Boolean(editLibraryDialog.errors.name)">
                        <FieldLabel for="edit-library-name">Library name</FieldLabel>
                        <FieldContent>
                            <Input id="edit-library-name" v-model="editLibraryDialog.name" type="text" required maxlength="255" :disabled="editLibraryDialog.processing" />
                            <FieldError v-if="editLibraryDialog.errors.name" :errors="[editLibraryDialog.errors.name]" />
                        </FieldContent>
                    </Field>
                    <Field orientation="vertical" :data-invalid="Boolean(editLibraryDialog.errors.allowed_extensions)">
                        <FieldLabel for="edit-library-extensions">Allowed extensions</FieldLabel>
                        <FieldContent>
                            <Input id="edit-library-extensions" v-model="editLibraryDialog.allowed_extensions" type="text" placeholder="jpg, png, pdf" :disabled="editLibraryDialog.processing" />
                            <FieldDescription>Separate extensions with commas. Leave empty to allow all supported extensions.</FieldDescription>
                            <FieldError v-if="editLibraryDialog.errors.allowed_extensions" :errors="[editLibraryDialog.errors.allowed_extensions]" />
                        </FieldContent>
                    </Field>
                </FieldGroup>
            </Form>
            <DialogFooter>
                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="outline" size="default" :disabled="editLibraryDialog.processing"><span>Cancel</span></Button>
                </DialogClose>
                <!-- Save -->
                <Button type="submit" form="edit-library-form" variant="primary" size="default" :loading="editLibraryDialog.processing" :disabled="editLibraryDialog.processing"><span>Save</span></Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
