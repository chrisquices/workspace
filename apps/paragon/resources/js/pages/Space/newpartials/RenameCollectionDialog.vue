<script setup lang="ts">
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Input } from "workspace-packages/ui/input";
import { update } from "@/actions/App/Http/Controllers/CollectionController";

const props = defineProps<{spaceUid: string}>();

// region --- Rename Collection ----------------------------------------------------------------------------------------
const renameCollectionDialog = useInertiaHelperForm({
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
            this.submit();
        },

        submit(): void {
            this.patch(update.url({spaceUid: props.spaceUid, uid: this.uid}), {
                invalidateCacheTags: ["space"],
                preserveState: true,
                onSuccess: function () {
                    renameCollectionDialog.hide();
                },
                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});
// endregion

defineExpose({show: renameCollectionDialog.show});
</script>

<template>
    <Dialog :open="renameCollectionDialog.isOpen" :dismissible="!renameCollectionDialog.processing" :processing="renameCollectionDialog.processing" @update:open="renameCollectionDialog.setOpen">
        <DialogContent>
            <DialogHeader><DialogTitle>Rename Collection</DialogTitle></DialogHeader>
            <Form id="rename-collection-form" @submit.prevent="renameCollectionDialog.handleSubmit()">
                <FieldGroup>
                    <Field orientation="vertical" :data-invalid="Boolean(renameCollectionDialog.errors.name)">
                        <FieldLabel for="rename-collection-name">Collection name</FieldLabel>
                        <FieldContent>
                            <Input id="rename-collection-name" v-model="renameCollectionDialog.name" type="text" required maxlength="255" :disabled="renameCollectionDialog.processing" />
                            <FieldError v-if="renameCollectionDialog.errors.name" :errors="[renameCollectionDialog.errors.name]" />
                        </FieldContent>
                    </Field>
                </FieldGroup>
            </Form>
            <DialogFooter>
                <!-- Cancel -->
                <DialogClose as-child><Button type="button" variant="outline" size="default" :disabled="renameCollectionDialog.processing"><span>Cancel</span></Button></DialogClose>
                <!-- Save -->
                <Button type="submit" form="rename-collection-form" variant="primary" size="default" :loading="renameCollectionDialog.processing" :disabled="renameCollectionDialog.processing"><span>Save</span></Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
