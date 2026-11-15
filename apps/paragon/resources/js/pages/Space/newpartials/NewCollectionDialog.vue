<script setup lang="ts">
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { store } from "@/actions/App/Http/Controllers/CollectionController";

const props = defineProps<{spaceUid: string}>();

// region --- New Collection ----------------------------------------------------------------------------------------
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
            this.post(store.url(props.spaceUid), {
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
// endregion

defineExpose({show: newCollectionDialog.show});
</script>

<template>
    <Dialog :open="newCollectionDialog.isOpen" :dismissible="!newCollectionDialog.processing" :processing="newCollectionDialog.processing" @update:open="newCollectionDialog.setOpen">
        <DialogContent>
            <DialogHeader><DialogTitle>New Collection</DialogTitle></DialogHeader>
            <Form id="new-collection-form" @submit.prevent="newCollectionDialog.handleSubmit()">
                <FieldGroup>
                    <Field orientation="vertical" :data-invalid="Boolean(newCollectionDialog.errors.name)">
                        <FieldLabel for="new-collection-name">Collection name</FieldLabel>
                        <FieldContent>
                            <Input id="new-collection-name" v-model="newCollectionDialog.name" type="text" required maxlength="255" :disabled="newCollectionDialog.processing" />
                            <FieldError v-if="newCollectionDialog.errors.name" :errors="[newCollectionDialog.errors.name]" />
                        </FieldContent>
                    </Field>
                </FieldGroup>
            </Form>
            <DialogFooter>
                <!-- Cancel -->
                <DialogClose as-child><Button type="button" variant="outline" size="default" :disabled="newCollectionDialog.processing"><span>Cancel</span></Button></DialogClose>
                <!-- Save -->
                <Button type="submit" form="new-collection-form" variant="primary" size="default" :loading="newCollectionDialog.processing" :disabled="newCollectionDialog.processing"><span>Save</span></Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
