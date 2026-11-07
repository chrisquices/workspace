<script setup lang="ts">
import {usePage} from '@inertiajs/vue3';
import {computed, onMounted, onBeforeUnmount, ref, shallowReadonly, shallowRef, toRef, watch} from 'vue';
import {createDropzone} from 'workspace-packages/ui-engines/dropzone';
import type {DropzoneEngine, DropzoneError, DropzoneState} from 'workspace-packages/ui-engines/dropzone';
import type {UploadConfig} from '@/types/upload';
import {provideDropzoneContext} from '@/components/Dropzone/utils';
import type {DropzoneProviderProps} from '@/components/Dropzone/types';

// region --- Dropzone Provider ------------------------------------------------------------------------------------------------------------

const props = withDefaults(defineProps<DropzoneProviderProps>(), {
  initialFiles: function () {
 return []; 
},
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
  'files-added': [files: File[], folderPaths: string[][]];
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

function openFolderPicker(): void {
  error.value = null;
  engine.value?.openFolderPicker();
}

const dropzoneElement = computed(function () {
 return overlayTarget.value ?? target.value; 
});

function mountDropzone(): void {
  if (!dropzoneElement.value) return;
  if (engine.value) return;

  const uploadConfig = page.props.config.upload;
  const accept = props.accept ?? uploadConfig.extensions.map(function (extension) {
 return `.${extension}`; 
});
  engine.value = createDropzone({
    element: dropzoneElement.value,
    config: {
      accept: accept.length ? accept : undefined,
      exclude: props.exclude,
      minSize: props.minSize,
      maxSize: props.maxSize ?? uploadConfig.maxSize,
      maxFiles: props.maxFiles ?? uploadConfig.maxFiles,
      maxTotalSize: props.maxTotalSize,
      multipleEnabled: props.multipleEnabled,
      openOnClickEnabled: props.openOnClickEnabled,
      disabled: props.disabled,
      dedupeEnabled: props.dedupeEnabled,
      videoPreviewEnabled: props.videoPreviewEnabled,
      imageThumbnailsEnabled: props.imageThumbnailsEnabled,
      videoThumbnailsEnabled: props.videoThumbnailsEnabled,
      audioThumbnailsEnabled: props.audioThumbnailsEnabled,
      onChange(value) {
        const addedFiles = value.files.slice(state.value.files.length);
        const addedFolderPaths = value.folderPaths?.slice(state.value.folderPaths?.length ?? 0) ?? [];
        state.value = value;
        emit('change', value);

        if (addedFiles.length || addedFolderPaths.length) {
          emit('files-added', addedFiles.map(function (entry) {
            return entry.file;
          }), addedFolderPaths);
        }
      },
      onError: reportError,
    },
  });
  state.value = engine.value.getState();
  engine.value.addFiles(props.initialFiles);
}

function unmountDropzone(): void {
  engine.value?.destroy();
  engine.value = null;
  state.value = {files: [], count: 0, totalSize: 0, draggingOver: false, disabled: props.disabled};
  error.value = null;
}

onMounted(mountDropzone);
onBeforeUnmount(unmountDropzone);
watch(dropzoneElement, function () {
  unmountDropzone();
  mountDropzone();
}, {flush: 'post'});

watch(function () {
 return props.disabled; 
}, function (disabled) {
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
  openFolderPicker: openFolderPicker,
  reportError: reportError,
};
provideDropzoneContext(context);
defineExpose(context);

// endregion
</script>

<template>
  <slot/>
</template>
