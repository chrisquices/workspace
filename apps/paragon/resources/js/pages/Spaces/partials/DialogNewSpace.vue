<script setup lang="ts">
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { store } from "@/actions/App/Http/Controllers/SpaceController";

const newSpaceDialog = useInertiaHelperForm({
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
                    allowed_extensions: Array.from(new Set(data.allowed_extensions
                        .toLowerCase()
                        .split(/[,\s]+/)
                        .map(function (extension) {
                            return extension.replace(/^\./, "");
                        })
                        .filter(Boolean))),
                };
            });
            this.submit();
        },

        submit(): void {
            this.post(store.url(), {
                invalidateCacheTags: ["space"],
                preserveState: true,

                onSuccess: function () {
                    newSpaceDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

defineExpose({
    show: newSpaceDialog.show,
});
</script>

<template>

    <!-- New Space Dialog -->
    <Dialog
        :open="newSpaceDialog.isOpen"
        :dismissible="!newSpaceDialog.processing"
        :processing="newSpaceDialog.processing"
        @update:open="newSpaceDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>New Space</DialogTitle>
            </DialogHeader>

            <Form id="new-space-dialog-form" @submit.prevent="newSpaceDialog.handleSubmit()">
                <FieldGroup>

                    <!-- Space name -->
                    <Field orientation="vertical" :data-invalid="Boolean(newSpaceDialog.errors.name)">
                        <FieldLabel for="new-space-dialog-form-name">Space name</FieldLabel>
                        <FieldContent>
                            <Input
                                id="new-space-dialog-form-name"
                                type="text"
                                v-model="newSpaceDialog.name"
                                required
                                maxlength="255"
                                :disabled="newSpaceDialog.processing" />

                            <FieldError v-if="newSpaceDialog.errors.name" :errors="[newSpaceDialog.errors.name]" />
                        </FieldContent>
                    </Field>

                    <!-- Allowed extensions -->
                    <Field orientation="vertical" :data-invalid="Boolean(newSpaceDialog.errors.allowed_extensions)">
                        <FieldLabel for="new-space-dialog-form-allowed-extensions">Allowed extensions</FieldLabel>
                        <FieldContent>
                            <Input
                                id="new-space-dialog-form-allowed-extensions"
                                type="text"
                                v-model="newSpaceDialog.allowed_extensions"
                                placeholder="jpg, png, pdf"
                                :disabled="newSpaceDialog.processing" />

                            <FieldDescription>Separate extensions with commas. Leave empty to allow all supported extensions.</FieldDescription>
                            <FieldError v-if="newSpaceDialog.errors.allowed_extensions" :errors="[newSpaceDialog.errors.allowed_extensions]" />
                        </FieldContent>
                    </Field>
                </FieldGroup>
            </Form>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="outline" size="default" :disabled="newSpaceDialog.processing">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="new-space-dialog-form" variant="primary" size="default" :loading="newSpaceDialog.processing" :disabled="newSpaceDialog.processing">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>

<style></style>
