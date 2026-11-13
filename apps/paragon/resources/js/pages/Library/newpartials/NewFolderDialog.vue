<script setup lang="ts">
import { useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "workspace-packages/ui/field";
import { Input } from "workspace-packages/ui/input";
import { store } from "@/actions/App/Http/Controllers/FileController";
import type { LibraryFolder } from "@/types/library";

const props = defineProps<{
    selectedFolder: LibraryFolder[];
}>();

// region --- New Folder -----------------------------------------------------------------------------------------------
const newFolderDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: true,
    },
    form: {
        name: "",
        parentUid: null as string | null,

        handleSubmit(): void {
            if (this.processing) return;

            this.name = this.name.trim();
            this.parentUid = props.selectedFolder.at(-1)?.uid ?? null;

            this.submit();
        },

        submit(): void {
            this.post(store.url(), {
                invalidateCacheTags: ["library"],

                onSuccess: function () {
                    newFolderDialog.hide();
                },
            });
        },
    },
});
defineExpose({show: newFolderDialog.show});
// endregion
</script>

<template>
    <!-- New Folder -->
    <Dialog
        :open="newFolderDialog.isOpen"
        :dismissible="!newFolderDialog.processing"
        :processing="newFolderDialog.processing"
        @update:open="newFolderDialog.setOpen">
        <DialogContent>
            <DialogHeader>
                <DialogTitle>New Folder</DialogTitle>
            </DialogHeader>

            <div>
                <form id="new-folder-form" @submit.prevent="newFolderDialog.handleSubmit()">
                    <FieldGroup>

                        <!-- Folder Name -->
                        <Field orientation="vertical" :data-invalid="Boolean(newFolderDialog.errors.name)">
                            <FieldLabel for="folder-name">Folder Name</FieldLabel>
                            <FieldContent>

                                <!-- Folder Name -->
                                <Input
                                    id="folder-name"
                                    type="text"
                                    v-model="newFolderDialog.name"
                                    required
                                    maxlength="255"
                                    :disabled="newFolderDialog.processing" />

                                <FieldError v-if="newFolderDialog.errors.name" :errors="[newFolderDialog.errors.name]" />
                            </FieldContent>
                        </Field>
                    </FieldGroup>
                </form>
            </div>

            <DialogFooter>

                <!-- Cancel -->
                <DialogClose as-child>

                    <!-- Cancel -->
                    <Button type="button" variant="outline" size="default" :disabled="newFolderDialog.processing" title="Cancel" aria-label="Cancel">
                        <span>Cancel</span>
                    </Button>
                </DialogClose>

                <!-- Save -->
                <Button type="submit" form="new-folder-form" variant="primary" size="default" :loading="newFolderDialog.processing" :disabled="newFolderDialog.processing" title="Save" aria-label="Save">
                    <span>Save</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
