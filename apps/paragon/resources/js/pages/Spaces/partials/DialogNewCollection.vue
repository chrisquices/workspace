<script setup lang="ts">
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { store } from "@/actions/App/Http/Controllers/CollectionController";
import type { SelectedSpace } from "@/types/space";

const props = defineProps<{
    selectedSpace: SelectedSpace
}>();

defineOptions({
    inheritAttrs: false,
});

defineExpose({
    get show() { return newCollectionDialog.show; },
});

const newCollectionDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        name: "",

        handleSubmit(): void {
            if (this.processing) return;

            this.name = this.name.trim();

            this.submit();
        },

        submit(): void {
            this.post(store.url(props.selectedSpace.uid), {
                invalidateCacheTags: ["space"],
                preserveState: true,

                onSuccess: function () {
                    newCollectionDialog.hide();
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

    <!-- New Collection Dialog -->
    <Dialog
        :open="newCollectionDialog.isOpen"
        :dismissible="!newCollectionDialog.processing"
        :processing="newCollectionDialog.processing"
        @update:open="newCollectionDialog.setOpen">
        <DialogContent v-bind="$attrs">
            <DialogHeader>
                <DialogTitle>New Collection</DialogTitle>
            </DialogHeader>

            <Form id="new-collection-dialog-form" @submit.prevent="newCollectionDialog.handleSubmit()">
                <FieldGroup>

                    <!-- Name -->
                    <Field orientation="vertical" :data-invalid="Boolean(newCollectionDialog.errors.name)">
                        <FieldLabel for="new-collection-dialog-form-name">Name</FieldLabel>
                        <FieldContent>
                            <Input
                                id="new-collection-dialog-form-name"
                                type="text"
                                v-model="newCollectionDialog.name"
                                required
                                maxlength="255"
                                autocomplete="off"
                                :disabled="newCollectionDialog.processing" />

                            <FieldError v-if="newCollectionDialog.errors.name" :errors="[newCollectionDialog.errors.name]" />
                        </FieldContent>
                    </Field>
                </FieldGroup>
            </Form>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="secondary" size="default" :disabled="newCollectionDialog.processing">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="new-collection-dialog-form" variant="primary" size="default" :loading="newCollectionDialog.processing" :disabled="newCollectionDialog.processing">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>

<style></style>
