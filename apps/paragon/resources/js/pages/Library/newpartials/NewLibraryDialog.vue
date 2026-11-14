<script setup lang="ts">
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { store } from "@/actions/App/Http/Controllers/LibraryController";

// region --- New Library ------------------------------------------------------------------------------------------
const newLibraryDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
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
            this.post(store.url(), {
                invalidateCacheTags: ["library"],
                preserveState: true,
                onSuccess: function () {
                    newLibraryDialog.hide();
                },
                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});
// endregion

defineExpose({show: newLibraryDialog.show});
</script>

<template>
    <Dialog :open="newLibraryDialog.isOpen" :dismissible="!newLibraryDialog.processing" :processing="newLibraryDialog.processing" @update:open="newLibraryDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>New Library</DialogTitle>
            </DialogHeader>
            <Form id="new-library-form" @submit.prevent="newLibraryDialog.handleSubmit()">
                <FieldGroup>
                    <Field orientation="vertical" :data-invalid="Boolean(newLibraryDialog.errors.name)">
                        <FieldLabel for="new-library-name">Library name</FieldLabel>
                        <FieldContent>
                            <Input id="new-library-name" v-model="newLibraryDialog.name" type="text" required maxlength="255" :disabled="newLibraryDialog.processing" />
                            <FieldError v-if="newLibraryDialog.errors.name" :errors="[newLibraryDialog.errors.name]" />
                        </FieldContent>
                    </Field>
                    <Field orientation="vertical" :data-invalid="Boolean(newLibraryDialog.errors.allowed_extensions)">
                        <FieldLabel for="new-library-extensions">Allowed extensions</FieldLabel>
                        <FieldContent>
                            <Input id="new-library-extensions" v-model="newLibraryDialog.allowed_extensions" type="text" placeholder="jpg, png, pdf" :disabled="newLibraryDialog.processing" />
                            <FieldDescription>Separate extensions with commas. Leave empty to allow all supported extensions.</FieldDescription>
                            <FieldError v-if="newLibraryDialog.errors.allowed_extensions" :errors="[newLibraryDialog.errors.allowed_extensions]" />
                        </FieldContent>
                    </Field>
                </FieldGroup>
            </Form>
            <DialogFooter>
                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="outline" size="default" :disabled="newLibraryDialog.processing"><span>Cancel</span></Button>
                </DialogClose>
                <!-- Save -->
                <Button type="submit" form="new-library-form" variant="primary" size="default" :loading="newLibraryDialog.processing" :disabled="newLibraryDialog.processing"><span>Save</span></Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
