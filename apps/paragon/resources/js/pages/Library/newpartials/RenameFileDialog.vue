<script setup lang="ts">
import {ref, toRef} from "vue";
import {toastFirstValidationError, useInertiaHelperForm} from "workspace-packages/inertia-helper";
import {Button} from "workspace-packages/ui/button";
import {Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle} from "workspace-packages/ui/dialog";
import {Field, FieldContent, FieldError, FieldGroup, FieldLabel} from "workspace-packages/ui/field";
import {Form} from "workspace-packages/ui/form";
import {InputGroup, InputGroupAddon, InputGroupInput, InputGroupText} from "workspace-packages/ui/input-group";
import FileController from "@/actions/App/Http/Controllers/FileController";
import {splitRenameFileName} from "@/lib/file-name";
import type {LibraryFolderMenuItem, LibraryItem} from "@/types/library";

const suffix = ref("");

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

function show(item: LibraryItem | LibraryFolderMenuItem): void {
  const parts = 'extension' in item ? splitRenameFileName(item) : {name: item.name, suffix: ''};
  suffix.value = parts.suffix;
  renameFileDialog.show({uid: item.uid, name: parts.name});
}

defineExpose({
  show: show,
  isOpen: toRef(renameFileDialog, "isOpen"),
  processing: toRef(renameFileDialog, "processing"),
});
</script>

<template>
  <Dialog
      :open="renameFileDialog.isOpen"
      :dismissible="!renameFileDialog.processing"
      :processing="renameFileDialog.processing"
      @update:open="renameFileDialog.setOpen">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Rename</DialogTitle>
      </DialogHeader>

      <Form id="rename-file-form" @submit.prevent="renameFileDialog.handleSubmit()">
        <FieldGroup>

          <Field orientation="vertical" :data-invalid="Boolean(renameFileDialog.errors.name)">
            <FieldLabel for="rename-file-name">File name</FieldLabel>
            <FieldContent>

              <InputGroup>
                <InputGroupInput id="rename-file-name" type="text" v-model="renameFileDialog.name" required :maxlength="255 - suffix.length" :disabled="renameFileDialog.processing"/>
                <InputGroupAddon v-if="suffix" align="inline-end">
                  <InputGroupText>{{ suffix }}</InputGroupText>
                </InputGroupAddon>
              </InputGroup>

              <FieldError v-if="renameFileDialog.errors.name" :errors="[renameFileDialog.errors.name]"/>
            </FieldContent>
          </Field>
        </FieldGroup>
      </Form>

      <DialogFooter>

        <DialogClose as-child>

          <Button type="button" variant="outline" size="default" :disabled="renameFileDialog.processing" title="Cancel" aria-label="Cancel">
            <span>Cancel</span>
          </Button>
        </DialogClose>

        <Button type="submit" form="rename-file-form" variant="primary" size="default" :loading="renameFileDialog.processing" :disabled="renameFileDialog.processing" title="Save" aria-label="Save">
          <span>Save</span>
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
