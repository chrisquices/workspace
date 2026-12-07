<script setup lang="ts">
import { computed, toRef } from "vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "workspace-packages/ui/field";
import { Form } from "workspace-packages/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "workspace-packages/ui/select";
import FileController from "@/actions/App/Http/Controllers/FileController";
import type { RestoreFolderOption, SpaceCollection, SpaceFolder } from "@/types/space";

const props = defineProps<{
    folders: SpaceFolder[]
    collections: SpaceCollection[]
}>();

const restoreFolders = computed(function (): RestoreFolderOption[] {
    const options: RestoreFolderOption[] = [];

    function append(folders: SpaceFolder[], prefix: string): void {
        for (const folder of folders) {
            const label = `${prefix} / ${folder.name}`;

            options.push({
                uid: folder.uid,
                label: label,
            });
            append(folder.children, label);
        }
    }

    for (const collection of props.collections) {
        append(props.folders.filter(function (folder) { return folder.collectionUid === collection.uid; }), collection.name);
    }

    return options;
});
const restoreFilesDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: false,
    },
    form: {
        uids: [] as string[],
        destinationFolderUid: null as string | null,

        handleSubmit(uids?: string[]): void {
            if (this.processing) return;

            uids ??= this.uids;
            if (!uids.length) return;

            if (!this.isOpen) {
                this.destinationFolderUid = null;
            }

            this.uids = uids.slice();

            this.submit();
        },

        submit(): void {
            this.patch(FileController.restoreMultiple.url(), {
                invalidateCacheTags: ["space"],
                only: ["items", "folders", "collections", "selectedCollection"],
                showProgress: false,
                preserveState: true,
                preserveScroll: true,

                onSuccess: function () {
                    restoreFilesDialog.hide();
                },

                onError: function (errors) {
                    if (errors.destinationFolderUid) {
                        restoreFilesDialog.show();

                        return;
                    }

                    toastFirstValidationError(errors);
                },
            });
        },
    },
});

defineExpose({
    handleSubmit: restoreFilesDialog.handleSubmit,
    processing: toRef(restoreFilesDialog, "processing"),
});
</script>

<template>

    <!-- Restore Files Dialog -->
    <Dialog
        :open="restoreFilesDialog.isOpen"
        :dismissible="!restoreFilesDialog.processing"
        :processing="restoreFilesDialog.processing"
        @update:open="restoreFilesDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Choose a restore folder</DialogTitle>
                <DialogDescription>Files whose original folder is unavailable will be restored here. Other items keep their original location.</DialogDescription>
            </DialogHeader>

            <Form id="restore-files-dialog-form" @submit.prevent="restoreFilesDialog.handleSubmit()">

                <!-- Destination folder -->
                <Field orientation="vertical" :data-invalid="Boolean(restoreFilesDialog.errors.destinationFolderUid)">
                    <FieldLabel for="restore-files-dialog-form-destination-folder-uid">Destination folder</FieldLabel>
                    <FieldContent>

                        <!-- Destination folder -->
                        <Select id="restore-files-dialog-form-destination-folder-uid" v-model="restoreFilesDialog.destinationFolderUid" :disabled="restoreFilesDialog.processing || !restoreFolders.length">
                            <SelectTrigger id="restore-files-dialog-form-destination-folder-uid" class="w-full">
                                <SelectValue placeholder="Choose a folder" />
                            </SelectTrigger>

                            <SelectContent>
                                <SelectItem v-for="folder in restoreFolders" :key="folder.uid" :value="folder.uid">{{ folder.label }}</SelectItem>
                            </SelectContent>
                        </Select>

                        <FieldDescription v-if="!restoreFolders.length" class="text-sm text-foreground-muted">Create a folder in a collection, then return to Trash to restore these files.</FieldDescription>
                        <FieldError v-if="restoreFilesDialog.errors.destinationFolderUid" :errors="[restoreFilesDialog.errors.destinationFolderUid]" />
                    </FieldContent>
                </Field>
            </Form>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>
                    <Button type="button" variant="outline" size="default" :disabled="restoreFilesDialog.processing">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Restore Files -->
                <Button type="submit" form="restore-files-dialog-form" variant="primary" size="default" :loading="restoreFilesDialog.processing" :disabled="restoreFilesDialog.processing || !restoreFilesDialog.destinationFolderUid">
                    <span>Restore Files</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>

<style></style>
