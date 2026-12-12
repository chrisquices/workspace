<script setup lang="ts">
import { reactive } from "vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "workspace-packages/ui/input-group";
import FileController from "@/actions/App/Http/Controllers/FileController";
import type { SpaceItem } from "@/types/space";

defineOptions({
    inheritAttrs: false,
});

defineExpose({
    get show() { return rename.show; },
});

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
                invalidateCacheTags: ["space"],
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
const rename = reactive({
    suffix: "",

    show(item: Pick<SpaceItem, "uid" | "name" | "type">): void {
        const extensionStart = item.type === "folder" ? -1 : item.name.lastIndexOf(".");

        rename.suffix = extensionStart === -1 ? "" : item.name.slice(extensionStart);

        renameFileDialog.show({
            uid: item.uid,
            name: extensionStart === -1 ? item.name : item.name.slice(0, extensionStart),
        });
    },
});
</script>

<template>

    <!-- Rename File Dialog -->
    <Dialog
        :open="renameFileDialog.isOpen"
        :dismissible="!renameFileDialog.processing"
        :processing="renameFileDialog.processing"
        @update:open="renameFileDialog.setOpen">
        <DialogContent v-bind="$attrs">
            <DialogHeader>
                <DialogTitle>Rename</DialogTitle>
            </DialogHeader>

            <Form id="rename-file-dialog-form" @submit.prevent="renameFileDialog.handleSubmit()">
                <FieldGroup>

                    <!-- File name -->
                    <Field orientation="vertical" :data-invalid="Boolean(renameFileDialog.errors.name)">
                        <FieldLabel for="rename-file-dialog-form-name">File name</FieldLabel>
                        <FieldContent>
                            <InputGroup>
                                <InputGroupInput
                                    id="rename-file-dialog-form-name"
                                    type="text"
                                    v-model="renameFileDialog.name"
                                    required
                                    :maxlength="255 - rename.suffix.length"
                                    :disabled="renameFileDialog.processing" />

                                <InputGroupAddon v-if="rename.suffix" align="inline-end">
                                    <InputGroupText>{{ rename.suffix }}</InputGroupText>
                                </InputGroupAddon>
                            </InputGroup>

                            <FieldError v-if="renameFileDialog.errors.name" :errors="[renameFileDialog.errors.name]" />
                        </FieldContent>
                    </Field>
                </FieldGroup>
            </Form>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="secondary" size="default" :disabled="renameFileDialog.processing" title="Cancel" aria-label="Cancel">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="rename-file-dialog-form" variant="primary" size="default" :loading="renameFileDialog.processing" :disabled="renameFileDialog.processing" title="Save" aria-label="Save">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>

<style></style>
