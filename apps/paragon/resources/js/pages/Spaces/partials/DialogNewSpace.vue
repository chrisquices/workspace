<script setup lang="ts">
import { reactive } from "vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { store } from "@/actions/App/Http/Controllers/SpaceController";

defineOptions({
    inheritAttrs: false,
});

defineExpose({
    show(): void {
        focus.created = false;

        newSpaceDialog.show();
    },
});

const focus = reactive({
    created: false,

    onClose(event: Event): void {
        if (focus.created) event.preventDefault();
    },
});

const newSpaceDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        name: "",
        allowedExtensions: [],

        handleSubmit(): void {
            if (this.processing) return;

            this.name = this.name.trim();

            this.submit();
        },

        submit(): void {
            this.post(store.url(), {
                invalidateCacheTags: ["space"],
                preserveState: true,

                onSuccess: function () {
                    focus.created = true;

                    newSpaceDialog.hide();
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});
</script>

<template>

    <!-- New Space Dialog -->
    <Dialog
        :open="newSpaceDialog.isOpen"
        :dismissible="!newSpaceDialog.processing"
        :processing="newSpaceDialog.processing"
        @update:open="newSpaceDialog.setOpen">
        <DialogContent v-bind="$attrs" @close-auto-focus="focus.onClose">
            <DialogHeader>
                <DialogTitle>New Space</DialogTitle>
            </DialogHeader>

            <Form id="new-space-dialog-form" @submit.prevent="newSpaceDialog.handleSubmit()">
                <FieldGroup>

                    <!-- Name -->
                    <Field orientation="vertical" :data-invalid="Boolean(newSpaceDialog.errors.name)">
                        <FieldLabel for="new-space-dialog-form-name">Name</FieldLabel>
                        <FieldContent>
                            <Input
                                id="new-space-dialog-form-name"
                                type="text"
                                v-model="newSpaceDialog.name"
                                required
                                maxlength="255"
                                autocomplete="off"
                                :disabled="newSpaceDialog.processing" />

                            <FieldError v-if="newSpaceDialog.errors.name" :errors="[newSpaceDialog.errors.name]" />
                        </FieldContent>
                    </Field>
                </FieldGroup>
            </Form>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="secondary" size="default" :disabled="newSpaceDialog.processing">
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
