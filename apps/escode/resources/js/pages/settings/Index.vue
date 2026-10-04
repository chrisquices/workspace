<script setup lang="ts">
import { Head } from "@inertiajs/vue3";
import { useInertiaPlusForm } from "workspace-packages/inertia-plus";
import { Card, CardContent, CardHeader, CardTitle } from "workspace-packages/ui/card";
import { Label } from "workspace-packages/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "workspace-packages/ui/select";
import * as SettingController from "@/actions/App/Http/Controllers/SettingController";
import type { Settings } from "@/types/settings";

const props = defineProps<{ settings: Settings }>();
const updateEditorForm = useInertiaPlusForm( { openable: false, minimumLoading: false }, {
    editor: props.settings.editor,

    handleSubmit(value: unknown): void {
      if (this.processing) return;

      if (value === props.settings.editor) return;
      if (value !== "phpstorm" && value !== "vscode" && value !== "cursor") {
        return;
      }

      this.editor = value;

      this.submit();
    },

    submit(): void {
      this.patch(SettingController.updateEditor().url, {
        preserveScroll: true,
        onError: () => {
          this.editor = props.settings.editor;
        },
      });
    },
  },
);
</script>

<template>
  <Head />

  <div class="flex min-h-full items-center p-4">

    <!-- Settings -->
    <Card class="mx-auto w-full max-w-5xl pb-4">
      <CardHeader class="sr-only">
        <CardTitle>Settings</CardTitle>
      </CardHeader>

      <CardContent class="flex items-center justify-between gap-4">
        <Label for="editor">Editor</Label>
        <div>

          <!-- PHPStorm -->
          <Select
            :model-value="updateEditorForm.editor ?? undefined"
            :disabled="updateEditorForm.processing"
            @update:model-value="updateEditorForm.handleSubmit">
            <SelectTrigger id="editor" class="w-48">
              <SelectValue placeholder="Select an editor" />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="phpstorm">PHPStorm</SelectItem>

              <SelectItem value="vscode">VS Code</SelectItem>

              <SelectItem value="cursor">Cursor</SelectItem>
            </SelectContent>
          </Select>
          <p v-if="updateEditorForm.errors.editor" id="editor-error" role="alert" class="mt-2 text-sm text-destructive">
            {{ updateEditorForm.errors.editor }}
          </p>
        </div>
      </CardContent>
    </Card>
  </div>
</template>
