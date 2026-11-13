<script setup lang="ts">
import {markRaw, onBeforeUnmount, onMounted, reactive, shallowRef} from 'vue';
import {usePage} from '@inertiajs/vue3';
import {CloudUpload} from '@lucide/vue';
import {Field, FieldContent, FieldError} from 'workspace-packages/ui/field';
import {toast} from 'vue-sonner';
import {toastFirstValidationError, useInertiaHelperForm} from 'workspace-packages/inertia-helper';
import UploadController from '@/actions/App/Http/Controllers/UploadController';
import {useDropzone} from 'workspace-packages/ui-engines/dropzone/vue';
import type {UploadConfig} from '@/types/upload';
import {UploadPanel} from '@/components/Upload';
import type {UploadFile} from '@/components/Upload';
import {mediaIcons} from '@/lib/media';

// region --- Library Uploads --------------------------------------------------------------------------------------------------------------

type LibraryUploadItem = UploadFile & {file: globalThis.File | null; parentUid: string | null; folderPath: string[]};

const props = defineProps<{
  currentFolder: string | null;
  disabled: boolean;
}>();

const uploadPage = usePage<{config: {upload: UploadConfig}}>();
const uploadDropTarget = shallowRef<HTMLElement | null>(null);

onMounted(function () {
  uploadDropTarget.value = document.body;
});

const dropzone = reactive(useDropzone({
  element: function () {
    return props.disabled ? null : uploadDropTarget.value;
  },
  config: function () {
    const config = uploadPage.props.config.upload;
    const accept = config.extensions.map(function (extension) {
      return `.${extension}`;
    });

    return {
      files: {
        accept: accept.length ? accept : undefined,
        limits: {maxSize: config.maxSize, maxFiles: config.maxFiles},
      },
      picker: {openOnClick: {enabled: false}},
      events: {
        onError: function (error) {
          toast.error(error.message);
        },
      },
    };
  },
  onFilesAdded: function (files, folderPaths) {
    upload.addFiles(files, folderPaths);
  },
}));

const uploadForm = useInertiaHelperForm({
  config: {openable: false, minimumLoading: false},
  form: {
    file: null as globalThis.File | null,
    clientId: '',
    parentUid: null as string | null,
    folderPath: [] as string[],

    handleSubmit(): void {
      if (this.processing) return;

      const item = upload.pendingUploads.shift();

      if (!item) return;

      item.state = 'uploading';
      this.file = item.file;
      this.clientId = item.id;
      this.parentUid = item.parentUid;
      this.folderPath = [...item.folderPath];

      this.clearErrors();

      this.submit(item);
    },

    submit(item: LibraryUploadItem): void {
      this.post(UploadController.store().url, {
        invalidateCacheTags: ['library'],
        only: ['libraryItems', 'folders'],
        showProgress: false,
        preserveScroll: true,
        preserveState: true,
        onProgress: function (progress) {
          item.progress = progress?.percentage ?? 0;
        },
        onSuccess: function () {
          item.state = 'completed';
          item.progress = 100;
        },
        onError: function (errors) {
          item.state = 'failed';
          item.error = Object.values(errors)[0];
          toastFirstValidationError(errors);
        },
        onHttpException: function () {
          item.state = 'failed';
          item.error = 'Upload failed. Please try again.';
          toast.error(item.error);

          return false;
        },
        onNetworkError: function () {
          item.state = 'failed';
          item.error = 'Connection lost. Please try again.';
          toast.error(item.error);

          return false;
        },
        onCancel: function () {
          upload.files = upload.files.filter(function (file) {
            return file.id !== item.id;
          });
        },
        onFinish: function () {
          uploadForm.file = null;
          uploadForm.handleSubmit();
        },
      });
    },
  },
});

const upload = reactive({
  files: [] as LibraryUploadItem[],
  pendingUploads: [] as LibraryUploadItem[],

  cancel(id: string): void {
    this.pendingUploads = this.pendingUploads.filter(function (file) {
      return file.id !== id;
    });
    this.files = this.files.filter(function (file) {
      return file.id !== id;
    });

    if (this.uploadForm.processing && this.uploadForm.clientId === id) {
      this.uploadForm.cancel();
    }
  },

  retry(id: string): void {
    const file = this.files.find(function (file) {
      return file.id === id && file.state === 'failed';
    });

    if (!file) return;

    file.state = 'queued';
    file.progress = 0;
    file.error = undefined;
    this.pendingUploads.push(file);
    this.uploadForm.handleSubmit();
  },

  addFiles(files: globalThis.File[], folderPaths: string[][]): void {
    for (const file of files) {
      this.enqueue(file, dropzone.engine?.getFolderPath(file) ?? []);
    }

    for (const path of folderPaths) {
      this.enqueue(null, path);
    }

    dropzone.engine?.clearFiles();
    this.uploadForm.handleSubmit();
  },

  enqueue(file: globalThis.File | null, folderPath: string[]): void {
    const type = file?.type.split('/')[0];
    const icon = file ? (type === 'image' || type === 'video' || type === 'audio' ? type : 'file') : 'folder';
    const item: LibraryUploadItem = {
      id: Array.from(crypto.getRandomValues(new Uint8Array(16)), function (byte) {
        return byte.toString(16).padStart(2, '0');
      }).join(''),
      file: file,
      parentUid: props.currentFolder,
      folderPath: folderPath,
      name: file?.name ?? folderPath[folderPath.length - 1],
      size: file?.size ?? 0,
      sizeFormatted: file ? dropzone.engine?.getFileSize(file).sizeFormatted ?? `${file.size} B` : 'Folder',
      icon: markRaw(mediaIcons[icon]),
      state: 'queued',
      progress: 0,
    };

    this.files.push(item);
    this.pendingUploads.push(item);
  },

  uploadForm: uploadForm,
});

function openFilePicker(): void {
  dropzone.openFilePicker();
}

function openFolderPicker(): void {
  dropzone.openFolderPicker();
}

onBeforeUnmount(function () {
  upload.pendingUploads.length = 0;
  uploadForm.cancel();
});

defineExpose({openFilePicker: openFilePicker, openFolderPicker: openFolderPicker});

// endregion
</script>

<template>

  <!-- Library Dropzone -->
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-200 ease-out motion-reduce:transition-none"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition-opacity duration-150 ease-in motion-reduce:transition-none"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0">
      <div
        v-if="!props.disabled && dropzone.state?.draggingOver"
        data-slot="dropzone-overlay"
        class="pointer-events-none fixed inset-3 z-modal flex items-center justify-center rounded-lg border border-dashed border-accent/20 bg-overlay backdrop-blur-xs"
        role="status">
        <div class="w-full max-w-md space-y-4 p-4">
          <div class="flex h-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-primary bg-primary/5 px-5 py-12 text-center backdrop-blur-2xl">
            <CloudUpload class="mb-4 size-8 text-foreground-muted" aria-hidden="true" />
            <p class="text-sm font-medium">Drop your files here</p>
            <p class="mt-2 max-w-xs text-xs text-foreground-muted">Choose one or more files.</p>
          </div>
          <Field v-if="dropzone.error" orientation="vertical" :data-invalid="true">
            <FieldContent>
              <FieldError :errors="[dropzone.error.message]" />
            </FieldContent>
          </Field>
        </div>
      </div>
    </Transition>
  </Teleport>

  <!-- Upload Panel -->
  <UploadPanel v-if="upload.files.length" :files="upload.files" @cancel="upload.cancel($event)" @retry="upload.retry($event)"/>
</template>
