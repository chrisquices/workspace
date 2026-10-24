<script setup lang="ts">
import {FileImage, Palette, Plus, Square, SquareDashed} from '@lucide/vue';
import {watch} from 'vue';
import {useInertiaHelperForm} from 'workspace-packages/inertia-helper';
import {Button} from 'workspace-packages/ui/button';
import {Caption} from 'workspace-packages/ui/caption';
import {Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from 'workspace-packages/ui/dialog';
import {Field, FieldDescription, FieldError, FieldLabel, FieldTitle} from 'workspace-packages/ui/field';
import {Form} from 'workspace-packages/ui/form';
import {Input} from 'workspace-packages/ui/input';
import {Label} from 'workspace-packages/ui/label';
import {RadioGroup, RadioGroupItem} from 'workspace-packages/ui/radio-group';
import {projectPresets} from '../project';
import type {ProjectDimensions, ProjectSettings} from '../project';

const emit = defineEmits<{
  create: [settings: ProjectSettings];
}>();

const createProject = useInertiaHelperForm({
  config: {openable: true, minimumLoading: false},
  form: {
    width: 1920,
    height: 1080,
    background: 'transparent' as ProjectSettings['background'],
    color: '#ffffff',
    format: 'png' as ProjectSettings['format'],

    handleSubmit(): void {
      if (this.processing) return;

      this.clearErrors();
      const width = Number(this.width);
      const height = Number(this.height);

      for (const [field, value] of [['width', width], ['height', height]] as const) {
        if (!Number.isInteger(value) || value < 1 || value > 16384) {
          this.setError(field, 'Use a whole number between 1 and 16,384.');
        }
      }

      if (!this.hasErrors && width * height > 67_108_864) {
        this.setError('height', 'Keep the canvas within 64 megapixels.');
      }

      if (this.background === 'custom' && !/^#[0-9a-f]{6}$/i.test(this.color)) {
        this.setError('color', 'Enter a six-digit hex color, such as #FFFFFF.');
      }

      if (this.hasErrors) return;

      this.submit({
        width,
        height,
        background: this.format === 'jpg' && this.background === 'transparent' ? 'white' : this.background,
        color: this.color,
        format: this.format,
      });
    },

    submit(settings: ProjectSettings): void {
      emit('create', settings);
      this.hide();
    },
  },
});

watch(() => createProject.format, format => {
  if (format === 'jpg' && createProject.background === 'transparent') {
    createProject.background = 'white';
  }
});

function show(dimensions: ProjectDimensions = {width: 1920, height: 1080}): void {
  createProject.defaults({width: dimensions.width, height: dimensions.height, background: 'transparent', color: '#ffffff', format: 'png'});
  createProject.resetAndClearErrors();
  createProject.show();
}

function setPreset(dimensions: ProjectDimensions): void {
  createProject.width = dimensions.width;
  createProject.height = dimensions.height;
  createProject.clearErrors('width', 'height');
}

defineExpose({show});
</script>

<template>

  <!-- New Project Dialog -->
  <Dialog :open="createProject.isOpen" @update:open="createProject.setOpen">
    <DialogContent class="flex flex-col overflow-hidden sm:max-w-xl">
      <DialogHeader class="shrink-0">
        <DialogTitle>New Project</DialogTitle>
        <DialogDescription>Choose a starting size and background for your canvas.</DialogDescription>
      </DialogHeader>

      <Form id="new-project-form" class="min-h-0 overflow-y-auto pr-1" novalidate @submit.prevent="createProject.handleSubmit()">

        <!-- Presets -->
        <div class="space-y-3">
          <Caption>Presets</Caption>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">

            <!-- Preset -->
            <Button
              v-for="preset in projectPresets" :key="preset.label" type="button" variant="outline"
              class="h-auto! flex-col gap-2 py-3 font-medium"
              :class="{'border-primary/50 bg-primary/10': createProject.width === preset.width && createProject.height === preset.height}"
              :aria-pressed="createProject.width === preset.width && createProject.height === preset.height"
              @click="setPreset(preset)"
            >
              <component :is="preset.icon" aria-hidden="true"/>
              <span class="text-xs">{{ preset.label }}</span>
              <span class="text-[10px] text-foreground-muted tabular-nums">{{ preset.width }} × {{ preset.height }}</span>
            </Button>
          </div>
        </div>

        <!-- Dimensions -->
        <div class="grid grid-cols-2 gap-4">

          <!-- Width -->
          <Field orientation="vertical" :data-invalid="Boolean(createProject.errors.width)">
            <FieldLabel for="project-width">Width</FieldLabel>
            <div class="relative">
              <Input id="project-width" v-model="createProject.width" name="width" type="number" min="1" max="16384" step="1" class="pr-10" :error="createProject.errors.width"/>
              <span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-foreground-muted">px</span>
            </div>
            <FieldError :errors="[createProject.errors.width]"/>
          </Field>

          <!-- Height -->
          <Field orientation="vertical" :data-invalid="Boolean(createProject.errors.height)">
            <FieldLabel for="project-height">Height</FieldLabel>
            <div class="relative">
              <Input id="project-height" v-model="createProject.height" name="height" type="number" min="1" max="16384" step="1" class="pr-10" :error="createProject.errors.height"/>
              <span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-foreground-muted">px</span>
            </div>
            <FieldError :errors="[createProject.errors.height]"/>
          </Field>
        </div>

        <!-- Default format -->
        <Field orientation="vertical">
          <FieldTitle id="project-format-label">Default format</FieldTitle>
          <RadioGroup v-model="createProject.format" class="grid-cols-2" aria-labelledby="project-format-label">
            <Label v-for="format in ['png', 'jpg']" :key="format" :for="`project-format-${format}`" class="cursor-pointer rounded-md border border-border p-3" :class="{'border-primary/50 bg-primary/5': createProject.format === format}">
              <RadioGroupItem :id="`project-format-${format}`" :value="format"/>
              <FileImage class="size-4 text-foreground-muted" aria-hidden="true"/>
              {{ format.toUpperCase() }}
            </Label>
          </RadioGroup>
        </Field>

        <!-- Background -->
        <Field orientation="vertical">
          <FieldTitle id="project-background-label">Background</FieldTitle>
          <RadioGroup v-model="createProject.background" class="grid-cols-1 sm:grid-cols-3" aria-labelledby="project-background-label">
            <Label for="project-transparent" class="rounded-md border border-border p-3 text-xs" :class="createProject.format === 'jpg' ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'">
              <RadioGroupItem id="project-transparent" value="transparent" :disabled="createProject.format === 'jpg'"/>
              <SquareDashed class="size-4 text-foreground-muted" aria-hidden="true"/>
              Transparent
            </Label>
            <Label for="project-white" class="cursor-pointer rounded-md border border-border p-3 text-xs">
              <RadioGroupItem id="project-white" value="white"/>
              <Square class="size-4 fill-white text-white" aria-hidden="true"/>
              White
            </Label>
            <Label for="project-custom" class="cursor-pointer rounded-md border border-border p-3 text-xs">
              <RadioGroupItem id="project-custom" value="custom"/>
              <Palette class="size-4 text-foreground-muted" aria-hidden="true"/>
              Custom color
            </Label>
          </RadioGroup>
          <FieldDescription v-if="createProject.format === 'jpg'">JPG uses a solid background.</FieldDescription>
        </Field>

        <!-- Background color -->
        <Field orientation="vertical" v-if="createProject.background === 'custom'" :data-invalid="Boolean(createProject.errors.color)">
          <FieldLabel for="project-color">Background color</FieldLabel>
          <div class="flex gap-2">
            <Input v-model="createProject.color" type="color" aria-label="Choose background color" class="w-12 shrink-0 cursor-pointer p-1" :error="createProject.errors.color"/>
            <Input id="project-color" v-model="createProject.color" name="color" maxlength="7" placeholder="#FFFFFF" :error="createProject.errors.color"/>
          </div>
          <FieldError :errors="[createProject.errors.color]"/>
        </Field>
      </Form>

      <DialogFooter class="shrink-0">

        <!-- Cancel -->
        <DialogClose as-child>
          <Button type="button" variant="outline">Cancel</Button>
        </DialogClose>

        <!-- Create -->
        <Button type="submit" form="new-project-form">
          <Plus aria-hidden="true"/>
          Create
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
