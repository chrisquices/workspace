<script setup lang="ts">
import {usePage} from '@inertiajs/vue3';
import {computed, onMounted, onBeforeUnmount, ref, shallowReadonly, shallowRef, watch} from 'vue';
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
  enabled: true,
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
const state = shallowRef<DropzoneState>(emptyState());
const error = shallowRef<DropzoneError | null>(null);

function emptyState(): DropzoneState {
  const uploadConfig = page.props.config.upload;
  const accept = props.files?.accept ?? uploadConfig.extensions.map(function (extension) {
    return `.${extension}`;
  });

  return {
    files: [], count: 0, totalSize: 0, draggingOver: false, disabled: !props.enabled,
    config: {
      enabled: props.enabled,
      files: {
        accept: accept.length ? accept : undefined,
        exclude: props.files?.exclude,
        limits: {
          minSize: props.files?.limits?.minSize,
          maxSize: props.files?.limits?.maxSize ?? uploadConfig.maxSize,
          maxFiles: props.files?.limits?.maxFiles ?? uploadConfig.maxFiles,
          maxTotalSize: props.files?.limits?.maxTotalSize,
        },
        multiple: {enabled: props.files?.multiple?.enabled ?? true},
        dedupe: {enabled: props.files?.dedupe?.enabled ?? true},
      },
      picker: {openOnClick: {enabled: props.picker?.openOnClick?.enabled ?? false}},
      previews: {video: {enabled: props.previews?.video?.enabled ?? false}},
      thumbnails: {
        image: {enabled: props.thumbnails?.image?.enabled ?? false},
        video: {enabled: props.thumbnails?.video?.enabled ?? false},
        audio: {enabled: props.thumbnails?.audio?.enabled ?? false},
      },
    },
  };
}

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

  engine.value = createDropzone({
    element: dropzoneElement.value,
    config: {
      enabled: props.enabled,
      files: emptyState().config.files,
      picker: {openOnClick: {enabled: props.picker?.openOnClick?.enabled ?? false}},
      previews: props.previews,
      thumbnails: props.thumbnails,
      events: {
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
    },
  });
  state.value = engine.value.getState();
  engine.value.addFiles(props.initialFiles);
}

function unmountDropzone(): void {
  engine.value?.destroy();
  engine.value = null;
  state.value = emptyState();
  error.value = null;
}

onMounted(mountDropzone);
onBeforeUnmount(unmountDropzone);
watch(dropzoneElement, function () {
  unmountDropzone();
  mountDropzone();
}, {flush: 'post'});

watch(function () {
  return props.enabled;
}, function (enabled) {
  if (engine.value) engine.value.config.enabled = enabled;
  else state.value = emptyState();
});

const context = {
  target: target,
  overlayTarget: overlayTarget,
  engine: shallowReadonly(engine),
  state: shallowReadonly(state),
  error: shallowReadonly(error),
  multiple: computed(function () {
    return props.files?.multiple?.enabled ?? true;
  }),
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
