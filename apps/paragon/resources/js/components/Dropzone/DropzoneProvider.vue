<script setup lang="ts">
import {usePage} from '@inertiajs/vue3';
import {ref, shallowReadonly, shallowRef, toRef, watch} from 'vue';
import {createDropzone} from 'workspace-packages/ui-engines/dropzone';
import type {DropzoneEngine, DropzoneError, DropzoneState} from 'workspace-packages/ui-engines/dropzone';
import type {UploadConfig} from '@/types/upload';
import {provideDropzoneContext} from '@/components/Dropzone/utils';
import type {DropzoneProviderProps} from '@/components/Dropzone/types';

const props = withDefaults(defineProps<DropzoneProviderProps>(), {
  initialFiles: () => [],
  multipleEnabled: true,
  openOnClickEnabled: false,
  disabled: false,
  dedupeEnabled: true,
  videoPreviewEnabled: false,
  imageThumbnailsEnabled: false,
  videoThumbnailsEnabled: false,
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
  const instance = createDropzone({
    element: element,
    config: {
      ...config,
      accept: accept.length ? accept : undefined,
      maxSize: props.maxSize ?? uploadConfig.maxSize,
      maxFiles: props.maxFiles ?? uploadConfig.maxFiles,
      onChange(value) {
        const addedFiles = value.files.slice(state.value.files.length);
        state.value = value;
        emit('change', value);

        if (addedFiles.length) {
          emit('files-added', addedFiles.map(entry => entry.file));
        }
      },
      onError: reportError,
    },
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
  if (engine.value) engine.value.config.disabled = disabled;
  else state.value = {...state.value, disabled: disabled};
});

const context = {
  target: target,
  overlayTarget: overlayTarget,
  engine: shallowReadonly(engine),
  state: shallowReadonly(state),
  error: shallowReadonly(error),
  multiple: toRef(props, 'multipleEnabled'),
  openFilePicker: openFilePicker,
  reportError: reportError,
};
provideDropzoneContext(context);
defineExpose(context);
</script>

<template>
  <slot/>
</template>
