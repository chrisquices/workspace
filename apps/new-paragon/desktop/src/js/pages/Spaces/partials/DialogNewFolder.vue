<script setup lang="ts">
import { Button } from "@/components/primitives/button";
import { files } from "@/lib/file-actions";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/primitives/dialog";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "@/components/primitives/field";
import { Form } from "@/components/primitives/form";
import { Input } from "@/components/primitives/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/primitives/input-group";

const emit = defineEmits<{ save: [] }>();
</script>

<template>

    <!-- New Folder Dialog -->
    <Dialog
        v-if="files.prompt"
        :open="true"
        :dismissible="!files.processing"
        :processing="files.processing"
        @update:open="open => { if (!open && !files.processing) { files.prompt = null; files.error = ''; } }">
        <DialogContent v-bind="$attrs">
            <DialogHeader>
                <DialogTitle>{{ files.prompt.title }}</DialogTitle>
            </DialogHeader>

            <Form id="new-folder-dialog-form" @submit.prevent="emit('save')">
                <FieldGroup>

                    <!-- Folder Name -->
                    <Field orientation="vertical" :data-invalid="Boolean(files.error)">
                        <FieldLabel for="new-folder-dialog-form-name">{{ files.prompt.title === 'Rename Collection' ? 'Collection Name' : 'Name' }}</FieldLabel>
                        <FieldContent>
                            <InputGroup v-if="files.prompt.suffix">
                                <InputGroupInput
                                    id="new-folder-dialog-form-name"
                                    type="text"
                                    v-model="files.prompt.name"
                                    required
                                    :maxlength="255 - files.prompt.suffix.length"
                                    :disabled="files.processing" />

                                <InputGroupAddon align="inline-end">
                                    <InputGroupText>{{ files.prompt.suffix }}</InputGroupText>
                                </InputGroupAddon>
                            </InputGroup>
                            <Input
                                v-else
                                id="new-folder-dialog-form-name"
                                type="text"
                                v-model="files.prompt.name"
                                required
                                maxlength="255"
                                :disabled="files.processing" />

                            <FieldError v-if="files.error" :errors="[files.error]" />
                        </FieldContent>
                    </Field>
                </FieldGroup>
            </Form>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="secondary" size="default" :disabled="files.processing" title="Cancel" aria-label="Cancel">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="new-folder-dialog-form" variant="primary" size="default" :loading="files.processing" :disabled="files.processing || !files.prompt.name.trim()" title="Save" aria-label="Save">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>

<style></style>
