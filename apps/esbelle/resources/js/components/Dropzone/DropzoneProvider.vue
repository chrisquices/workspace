<script setup lang="ts">
import {usePage} from '@inertiajs/vue3';
import {ref, shallowReadonly, shallowRef, toRef, watch} from 'vue';
import {createDropzone} from 'workspace-packages/ui-interactions/dropzone';
import type {DropzoneEngine, DropzoneError, DropzoneState} from 'workspace-packages/ui-interactions/dropzone';
import type {UploadConfig} from '@/types/upload';
import {provideDropzoneContext} from './utils';
import type {DropzoneProviderProps} from './types';

const props = withDefaults(defineProps<DropzoneProviderProps>(), {
  initialFiles: () => [],
  multiple: true,
  openOnClick: false,
  disabled: false,
  dedupe: true,
  videoPreview: false,
  generateImageThumbnail: false,
  generateVideoThumbnail: false,
});
const emit = defineEmits<{
  change: [state: DropzoneState];
  'files-added': [files: File[]];
  error: [error: DropzoneError];
}>();

const page = usePage<{config: {upload: UploadConfig}}>();
const target = ref<HTMLElement | null>(null);
const overlayTarget = ref<HTMLElement | null>(null);
const engine = shallowRef<DropzoneEngine | null>(null);
const state = shallowRef<DropzoneState>({files: [], count: 0, totalSize: 0, draggingOver: false, disabled: props.disabled});
const error = shallowRef<DropzoneError | null>(null);

function reportError(failure: DropzoneError): void {
  error.value = failure;
  emit('error', failure);
}

function openFilePicker(): void {
  error.value = null;
  engine.value?.openFilePicker();
}

watch(() => overlayTarget.value ?? target.value, (element, _, onCleanup) => {
  if (!element) return;

  const {initialFiles, ...config} = props;
  const uploadConfig = page.props.config.upload;
  const accept = props.accept ?? uploadConfig.extensions.map(extension => `.${extension}`);
  const instance = createDropzone(element, {
    ...config,
    accept: accept.length ? accept : undefined,
    maxSize: props.maxSize ?? uploadConfig.maxSize,
    maxFiles: props.maxFiles ?? uploadConfig.maxFiles,
    onChange(value) {
      const addedFiles = value.files.slice(state.value.files.length);
      state.value = value;
      emit('change', value);
      if (addedFiles.length) emit('files-added', addedFiles.map(entry => entry.file));
    },
    onError: reportError,
  });

  engine.value = instance;
  state.value = instance.getState();
  instance.addFiles(initialFiles);

  onCleanup(() => {
    instance.destroy();
    engine.value = null;
    state.value = {files: [], count: 0, totalSize: 0, draggingOver: false, disabled: props.disabled};
    error.value = null;
  });
}, {flush: 'post'});

watch(() => props.disabled, disabled => {
  if (engine.value) engine.value.setDisabled(disabled);
  else state.value = {...state.value, disabled};
});

const context = {
  target,
  overlayTarget,
  engine: shallowReadonly(engine),
  state: shallowReadonly(state),
  error: shallowReadonly(error),
  multiple: toRef(props, 'multiple'),
  openFilePicker,
  reportError,
};
provideDropzoneContext(context);
defineExpose(context);
</script>

<template>
  <slot/>
</template>
