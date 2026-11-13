<script setup lang="ts">
import { toRef } from "vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { InputGroup, InputGroupInput } from "workspace-packages/ui/input-group";
import FileController from "@/actions/App/Http/Controllers/FileController";

// region --- Rename File ----------------------------------------------------------------------------------------------
const renameFileDialog = useInertiaHelperForm({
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
            this.patch(FileController.update(this.uid).url, {
                invalidateCacheTags: ["library"],
                preserveScroll: true,
                preserveState: true,

                onSuccess: function () {
                    renameFileDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});
defineExpose({
    show: renameFileDialog.show,
    isOpen: toRef(renameFileDialog, "isOpen"),
    processing: toRef(renameFileDialog, "processing"),
});
// endregion
</script>

<template>
    <!-- Rename -->
    <Dialog
        :open="renameFileDialog.isOpen"
        :dismissible="!renameFileDialog.processing"
        :processing="renameFileDialog.processing"
        @update:open="renameFileDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Rename</DialogTitle>
            </DialogHeader>

            <div>
                <form id="rename-file-form" @submit.prevent="renameFileDialog.handleSubmit()">
                    <FieldGroup>

                        <!-- File name -->
                        <Field orientation="vertical" :data-invalid="Boolean(renameFileDialog.errors.name)">
                            <FieldLabel for="rename-file-name">File name</FieldLabel>
                            <FieldContent>

                                <!-- File name -->
                                <InputGroup>
                                    <InputGroupInput id="rename-file-name" type="text" v-model="renameFileDialog.name" required maxlength="255" :disabled="renameFileDialog.processing" />
                                </InputGroup>

                                <FieldError v-if="renameFileDialog.errors.name" :errors="[renameFileDialog.errors.name]" />
                            </FieldContent>
                        </Field>
                    </FieldGroup>
                </form>
            </div>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>

                    <!-- Cancel -->
                    <Button type="button" variant="outline" size="default" :disabled="renameFileDialog.processing" title="Cancel" aria-label="Cancel">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="rename-file-form" variant="primary" size="default" :loading="renameFileDialog.processing" :disabled="renameFileDialog.processing" title="Save" aria-label="Save">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
