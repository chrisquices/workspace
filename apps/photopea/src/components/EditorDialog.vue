<script setup lang="ts">
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from 'workspace-packages/ui/dialog';
import { Button } from 'workspace-packages/ui/button';
import Action from './Action.vue';
import EditorField from './EditorField.vue';
const props = defineProps<{
    editor: any;
}>();
const presets = [{ name: 'HD', width: 1280, height: 720 }, { name: 'Full HD', width: 1920, height: 1080 }, { name: 'Square', width: 1080, height: 1080 }, { name: 'A4 · 150 DPI', width: 1240, height: 1754 }];
</script>
<template>

    <!-- Editor dialog -->
    <Dialog
        :open="!!props.editor.dialog"
        :dismissible="!props.editor.busy"
        :processing="props.editor.busy"
        @update:open="props.editor.closeDialog">
        <DialogContent class="editor-dialog">
            <DialogHeader>
                <DialogTitle>{{ props.editor.dialog?.title }}</DialogTitle>
                <DialogDescription :class="[props.editor.dialog?.message ? '' : 'sr-only']">{{ props.editor.dialog?.message || 'Review the options, then confirm or close this dialog.' }}</DialogDescription>
            </DialogHeader>

            <div class="dialog-body">
                <div v-if="props.editor.dialog?.id === 'new'" class="document-presets"><Action v-for="preset in presets" :key="preset.name" :label="preset.name" :text="preset.name" @click="props.editor.usePreset(preset.width, preset.height)" /></div>
                <img v-if="props.editor.dialogPreview" class="dialog-preview" :src="props.editor.dialogPreview" alt="Preview" />
                <EditorField v-for="field in props.editor.dialogFields" :id="'dialog-' + field.key" :key="field.key" :label="field.label" :type="field.type" :model-value="props.editor.values[field.key]" :min="field.min" :max="field.max" :step="field.step" :options="field.options" @update:model-value="props.editor.updateDialogValue(field.key, $event)" />
                <ul v-if="props.editor.dialog?.lines" class="support-list"><li v-for="line in props.editor.dialog.lines" :key="line">{{ line }}</li></ul>
                <p v-if="props.editor.error" class="dialog-error">{{ props.editor.error }}</p>
            </div>

            <DialogFooter>

                <!-- Dialog actions -->
                <Button type="button" variant="secondary" size="sm" :disabled="props.editor.busy" class="editor-action" @click="props.editor.closeDialog()">
                    {{ props.editor.dialog?.onConfirm ? 'Cancel' : 'Close' }}
                </Button>

                <!-- Confirm -->
                <Button v-if="props.editor.dialog?.onConfirm" type="button" variant="primary" size="sm" :disabled="props.editor.busy" class="editor-action confirm-button" @click="props.editor.confirmDialog()">
                    {{ props.editor.dialog.confirm || (props.editor.dialog.id === 'new' ? 'Create' : props.editor.dialog.id === 'export' ? 'Save' : 'OK') }}
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
