<script setup lang="ts">
import {Head, usePoll} from '@inertiajs/vue3';
import {Clipboard, Download, Image, Info, Music, Plus, Trash2, Upload, Video, X,} from '@lucide/vue';
import {computed, reactive, markRaw, onBeforeUnmount, onMounted, ref, shallowRef, watch} from 'vue';
import {toast} from 'vue-sonner';
import {useEventListener, useMediaQuery} from '@vueuse/core';
import {toastFirstValidationError, useInertiaHelperForm} from 'workspace-packages/inertia-helper';
import {createSelection } from 'workspace-packages/ui-engines/selection';
import type {SelectionRect} from 'workspace-packages/ui-engines/selection';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from 'workspace-packages/ui/alert-dialog';
import {Badge} from 'workspace-packages/ui/badge';
import {Button} from 'workspace-packages/ui/button';
import {ButtonGroup} from 'workspace-packages/ui/button-group';
import {Checkbox} from 'workspace-packages/ui/checkbox';
import { ContextMenu, ContextMenuContent, ContextMenuGroup, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger, ContextMenuTrigger } from 'workspace-packages/ui/context-menu';
import {Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from 'workspace-packages/ui/empty';
import {Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay} from 'workspace-packages/ui/grid';
import { Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingActions, PageSectionHeadingTitle } from 'workspace-packages/ui/page';
import {Slider} from 'workspace-packages/ui/slider';
import {Spinner} from 'workspace-packages/ui/spinner';
import {TruncateMiddle} from 'workspace-packages/ui/truncate-middle';
import {Sidebar, SidebarContent, SidebarHeader} from 'workspace-packages/ui/sidebar';
import FileName from '@/components/FileName.vue';
import {copyImageToClipboard as packageCopyImageToClipboard, canCopyImageToClipboard,} from '@/lib/clipboard';
import FileController from '@/actions/App/Http/Controllers/FileController';
import UploadController from '@/actions/App/Http/Controllers/UploadController';
import {Dropzone, DropzoneOverlay, DropzoneProvider} from '@/components/Dropzone';
import {PreviewProvider} from '@/components/Preview';
import {UploadPanel } from '@/components/Upload';
import type {UploadFile} from '@/components/Upload';
import {mediaIcons} from '@/lib/media';
import type {LibraryExportFormat, LibraryItem} from '@/types/library';

// region --- Library ----------------------------------------------------------------------------------------------------------------------

type LibraryUploadFile = UploadFile & { file: globalThis.File };

const props = defineProps<{
  libraryItems: LibraryItem[];
  albumPath?: { label: string; href?: string }[];
}>();

onBeforeUnmount(function () {
  upload.pendingUploads.length = 0;
  upload.uploadForm.cancel();
});

// region --- Thumbnails -------------------------------------------------------------------------------------------------------------------
const thumbnails = reactive({
  loadedAnimatedUrl: null as string | null,
  activeThumbnailUid: null as string | null,
  canAnimateThumbnails: useMediaQuery('(hover: hover) and (prefers-reduced-motion: no-preference)'),
  thumbnailSize: [12],

  showAnimatedThumbnail(item: LibraryItem, event: PointerEvent): void {
    if (!this.canAnimateThumbnails || event.pointerType === 'touch' || !item.thumbnailAnimatedUrl) {
      return;
    }

    this.activeThumbnailUid = item.uid;
    this.loadedAnimatedUrl = null;
  },

  hideAnimatedThumbnail(): void {
    this.activeThumbnailUid = null;
    this.loadedAnimatedUrl = null;
  },
});

watch(function () {
 return thumbnails.canAnimateThumbnails; 
}, function () {
 return thumbnails.hideAnimatedThumbnail(); 
});

// endregion

// region --- Pending Thumbnails -----------------------------------------------------------------------------------------------------------
// TODO Replace entire flow with laravel reverb
const pendingThumbnails = reactive({
  hasPendingThumbnails: computed(function () {
 return props.libraryItems.some(function (item) {
 return item.thumbnailPending; 
}); 
}),
  thumbnailPoll: usePoll(2000, {only: ['libraryItems']}, {autoStart: false}),

  startPolling(): void {
    onMounted(function () {
      if (pendingThumbnails.hasPendingThumbnails) {
        pendingThumbnails.thumbnailPoll.start();
      }
    });

    watch(function () {
 return pendingThumbnails.hasPendingThumbnails; 
}, function (pending) {
 return pending ? pendingThumbnails.thumbnailPoll.start() : pendingThumbnails.thumbnailPoll.stop(); 
});
  },
});

pendingThumbnails.startPolling();

// endregion

// region --- Selection --------------------------------------------------------------------------------------------------------------------
const selection = shallowRef<ReturnType<typeof createSelection<string>> | null>(null);
const selectionGrid = shallowRef<InstanceType<typeof Grid> | null>(null);
const selectionMarquee = shallowRef<SelectionRect | null>(null);
const selectedUids = ref<string[]>([]);
const allSelected = computed(function () {
 return props.libraryItems.length > 0 && selectedUids.value.length === props.libraryItems.length; 
});

const selectionElement = computed(function () {
 return selectionGrid.value?.$el as HTMLElement | undefined; 
});

function mountSelection(): void {
  if (!selectionElement.value) return;
  if (selection.value) return;

  const uids = props.libraryItems.map(function (item) {
 return item.uid; 
});
  selection.value = createSelection<string>({
    element: selectionElement.value,
    config: {
      count: uids.length,
      getItemKey: function (index) {
 return uids[index]; 
},
      mode: 'multi',
      itemSelector: '[data-slot="grid-item"]',
      onEnter: function ({state}) {
        if (state.focused !== null) activateItem(state.focused);
      },
      onFocusRequest: function ({index}) {
 return selectionElement.value?.querySelectorAll<HTMLElement>('[data-slot="grid-item"]')[index]?.focus(); 
},
      onChange: function (state) {
        selectedUids.value = state.selected;
        selectionMarquee.value = state.marquee;
      },
    },
  });

}

function unmountSelection(): void {
  selection.value?.destroy();
  selection.value = null;
}

onMounted(mountSelection);
onBeforeUnmount(unmountSelection);
watch([function () {
 return props.libraryItems.map(function (item) {
 return item.uid; 
}); 
}, selectionElement], function ([uids, container], [previousUids = [], previousContainer]) {
  if (selection.value && container === previousContainer && uids.length === previousUids.length && uids.every(function (uid, index) {
 return uid === previousUids[index]; 
})) {
    return;
  }

  const previous = selection.value?.getState();
  const selected = new Set(previous?.selected);
  const focused = previous?.focused == null ? -1 : uids.indexOf(previousUids[previous.focused]);
  unmountSelection();
  mountSelection();

  selectedUids.value = uids.filter(function (uid) {
 return selected.has(uid); 
});
  selectionMarquee.value = null;
  uids.forEach(function (uid, index) {
    if (selected.has(uid)) selection.value?.toggle(index);
  });
  selection.value?.setFocused(focused < 0 ? null : focused);
}, {flush: 'post'});

useEventListener('keydown', function (event: KeyboardEvent) {
  if (event.defaultPrevented || event.altKey || event.shiftKey || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'a') {
    return;
  }

  if (!selection.value || !props.libraryItems.length) return;

  const target = event.target;

  if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"], [role="searchbox"], [role="combobox"]'))) {
    return;
  }

  if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"]')) {
    return;
  }

  event.preventDefault();
  selection.value.selectAll();
});

function activateItem(index: number, event?: MouseEvent): void {
  if (event && event.detail > 1) return;

  const item = props.libraryItems[index];
  if (!item) return;

  if (selectedUids.value.length) selection.value?.toggle(index);
  else showPreview(item);
}

// endregion

// region --- Dropzone ---------------------------------------------------------------------------------------------------------------------
const dropzone = ref<InstanceType<typeof DropzoneProvider> | null>(null);

// endregion

// region --- Preview ----------------------------------------------------------------------------------------------------------------------
const preview = ref<InstanceType<typeof PreviewProvider> | null>(null);
const contextItem = ref<LibraryItem | null>(null);

function showContextMenu(item: LibraryItem): void {
 contextItem.value = item; 
}

function stopSelectionClick(): void {}

function showPreview(item: LibraryItem) {
  thumbnails.hideAnimatedThumbnail();
  preview.value?.open(function () {
 return props.libraryItems; 
}, item.uid);
}

// endregion

// region --- Upload File ------------------------------------------------------------------------------------------------------------------

const uploadForm = useInertiaHelperForm({
  config: {openable: false, minimumLoading: false},
  form: {
    file: null as globalThis.File | null,
    clientId: '',

    handleSubmit(): void {
      if (this.processing) return;

      const item = upload.pendingUploads.shift();

      if (!item) return;

      item.state = 'uploading';
      this.file = item.file;
      this.clientId = item.id;

      this.clearErrors();

      this.submit(item);
    },

    submit(item: LibraryUploadFile): void {

      this.post(UploadController.store().url, {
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
  files: [] as LibraryUploadFile[],
  pendingUploads: [] as LibraryUploadFile[],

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

  addFiles(files: globalThis.File[]): void {
    if (!files.length) return;

    for (const file of files) {
      const type = file.type.split('/')[0];
      const item: LibraryUploadFile = {
        id: Array.from(crypto.getRandomValues(new Uint8Array(16)), function (byte) {
 return byte.toString(16).padStart(2, '0'); 
}).join(''),
        file: file,
        name: file.name,
        size: file.size,
        sizeFormatted: dropzone.value?.engine?.getFileSize(file).sizeFormatted ?? `${file.size} B`,
        icon: markRaw(mediaIcons[type === 'image' || type === 'video' || type === 'audio' ? type : 'file']),
        state: 'queued',
        progress: 0,
      };

      upload.files.push(item);
      upload.pendingUploads.push(item);
    }

    dropzone.value?.engine?.clearFiles();
    this.uploadForm.handleSubmit();
  },

  uploadForm: uploadForm,
});

// endregion

// region --- Delete File ------------------------------------------------------------------------------------------------------------------
const deleteFileAlertDialog = useInertiaHelperForm({
  config: {openable: true, minimumLoading: false},
  form: {
    uid: '',
    name: '',

    handleSubmit(): void {
      if (this.processing) return;

      this.submit();
    },

    submit(): void {

      this.delete(FileController.deleteMethod(this.uid).url, {
        preserveScroll: true,
        preserveState: true,
        onSuccess: function () {
 return deleteFileAlertDialog.hide(); 
},
        onError: toastFirstValidationError,
      });
    },
  },
});

// endregion

// region --- Delete Multiple Files --------------------------------------------------------------------------------------------------------
// Keep the confirmation count visible while the form resets during its closing fade.
const deleteMultipleCount = ref(0);
const deleteMultipleFilesAlertDialog = useInertiaHelperForm({
  config: {openable: true, minimumLoading: false},
  form: {
    uids: [] as string[],

    handleSubmit(): void {
      if (this.processing) return;
      if (!this.uids.length) return;

      this.submit();
    },

    submit(): void {

      this.delete(FileController.deleteMultiple().url, {
        preserveScroll: true,
        preserveState: true,
        onSuccess: function () {
 return deleteMultipleFilesAlertDialog.hide(); 
},
        onError: function (errors) {
          const remainingUids = new Set(props.libraryItems.map(function (item) {
 return item.uid; 
}));
          deleteMultipleFilesAlertDialog.uids = deleteMultipleFilesAlertDialog.uids.filter(function (uid) {
 return remainingUids.has(uid); 
});
          toastFirstValidationError(errors);

          if (deleteMultipleFilesAlertDialog.uids.length) {
            deleteMultipleCount.value = deleteMultipleFilesAlertDialog.uids.length;
          } else {
            deleteMultipleFilesAlertDialog.hide();
          }
        },
      });
    },
  },
});

function showDeleteMultipleFilesAlertDialog(): void {
  if (deleteMultipleFilesAlertDialog.processing || !selectedUids.value.length) {
    return;
  }

  const uids = [...selectedUids.value];
  deleteMultipleCount.value = uids.length;
  deleteMultipleFilesAlertDialog.clearErrors();
  deleteMultipleFilesAlertDialog.show({uids: uids});
}

// endregion

// region --- Download File ----------------------------------------------------------------------------------------------------------------
const downloadFile = reactive({
  submit(item: LibraryItem, format: 'original' | `${LibraryItem['resolutions'][number]['value']}-${'source' | 'png' | 'jpg'}`): void {
    window.location.assign(FileController.download(item.uid, {query: {format: format}}).url);
  },
});

// endregion

// region --- Copy Image To Clipboard ------------------------------------------------------------------------------------------------------
const copyImageToClipboard = reactive({
  processing: false,

  async handle(item: LibraryItem, format: LibraryExportFormat): Promise<void> {
    if (this.processing || item.type !== 'image') return;
    if (!canCopyImageToClipboard()) return;

    try {
      this.processing = true;

      await packageCopyImageToClipboard(FileController.download(item.uid, {query: {format: format === 'source' ? 'original' : `${format}-png`}}).url);

      toast.success('Copied to clipboard.');
    } catch {
      toast.error('Unable to copy to clipboard.');
    } finally {
      this.processing = false;
    }
  },
});

// endregion

// endregion
</script>

<template>
  <div class="flex min-h-0 flex-1">
    <Head title="Library" />

    <!-- Library sidebar -->
            <Sidebar collapsible="none" size="default" class="">
                <SidebarHeader class="flex-row items-center justify-between pl-4">
                    <h1 class="font-semibold tracking-wide">Library</h1>
    
                    <!-- Library header action -->
                    <Button type="button" variant="ghost" size="icon" @click="dropzone?.openFilePicker()">
                        <Plus />
                    </Button>
                </SidebarHeader>
    
                <!-- Library content -->
                <SidebarContent>
                    <div />
                </SidebarContent>
            </Sidebar>

    <PreviewProvider ref="preview">

      <!-- Library Dropzone -->
        <DropzoneProvider ref="dropzone" @files-added="upload.addFiles($event)" @error="error => toast.error(error.message)">
          <DropzoneOverlay>
            <Dropzone/>
          </DropzoneOverlay>
        </DropzoneProvider>
      
        <UploadPanel v-if="upload.files.length" :files="upload.files" @cancel="upload.cancel($event)" @retry="upload.retry($event)"/>
      
        <!-- Library browser -->
        <Page class="relative flex flex-1 flex-col pb-4">
      
          <!-- Library -->
          <PageSection>
            <PageSectionHeading class="sm:h-auto sm:flex-wrap">
              <PageSectionHeadingTitle>Library</PageSectionHeadingTitle>
              <PageSectionHeadingActions class="min-h-control-height min-w-0">
                <Transition
                  mode="out-in"
                  enter-active-class="transition-opacity duration-200 ease-out motion-reduce:transition-none"
                  enter-from-class="opacity-0"
                  enter-to-class="opacity-100"
                  leave-active-class="transition-opacity duration-150 ease-in motion-reduce:transition-none"
                  leave-from-class="opacity-100"
                  leave-to-class="opacity-0">
                  <div v-if="selectedUids.length" key="selection-actions" class="flex max-w-full flex-wrap items-center gap-2"
                       role="group" :inert="!selectedUids.length">
                    <span class="px-2 text-sm font-medium" role="status">{{ selectedUids.length }} selected</span>
      
                    <!-- Deselect All -->
                    <Button type="button" v-if="allSelected" variant="ghost" size="sm" @click="selection?.clear()">
                      Deselect All
                    </Button>
      
                    <!-- Select All -->
                    <Button type="button" v-else variant="ghost" size="sm" @click="selection?.selectAll()">
                      Select All
                    </Button>
      
                    <!-- Selected Media Actions -->
                    <ButtonGroup>
      
                      <!-- Delete -->
                      <Button type="button" variant="outline" size="sm" class="text-destructive" :disabled="deleteMultipleFilesAlertDialog.processing" @click="showDeleteMultipleFilesAlertDialog()">
                        <Trash2/>
                        <span class="sr-only sm:not-sr-only">Delete</span>
                      </Button>
                    </ButtonGroup>
      
                    <!-- Clear Selection -->
                    <Button type="button" variant="ghost" size="icon-sm" @click="selection?.clear()">
                      <X/>
                    </Button>
                  </div>
                  <div v-else key="library-actions" class="flex items-center gap-2" :inert="selectedUids.length > 0">
      
                    <!-- Thumbnail Size -->
                    <Slider v-model="thumbnails.thumbnailSize" :min="8" :max="20" :step="1" size="sm" class="w-32 min-w-16"/>
      
                    <!-- Upload Asset -->
                    <Button type="button" variant="primary" size="default" @click="dropzone?.openFilePicker()">
                      <Upload/>
                      Upload Asset
                    </Button>
                  </div>
                </Transition>
              </PageSectionHeadingActions>
            </PageSectionHeading>
      
            <PageSectionContent>
      
              <!-- Your Library is empty -->
              <Empty v-if="!libraryItems.length">
                <EmptyHeader>
                  <EmptyMedia>
                    <Image class="size-10"/>
                  </EmptyMedia>
                  <EmptyTitle>Your Library is empty</EmptyTitle>
                  <EmptyDescription>Upload assets to get started.</EmptyDescription>
                </EmptyHeader>
              </Empty>
      
              <div v-else class="relative">
      
                <!-- Library file actions -->
                <ContextMenu>
                  <ContextMenuTrigger as-child>
      
              <!-- Library files -->
              <Grid ref="selectionGrid" as="ul" :item-size="`${thumbnails.thumbnailSize[0]}rem`" class="relative select-none" tabindex="0">
                <GridItem v-for="(item, index) in libraryItems" :key="item.uid" as="li" role="button" tabindex="0" class="group/grid-item relative" @focusin="selection?.setFocused(index)" @contextmenu="showContextMenu(item)" interactive
                              :selected="selectedUids.includes(item.uid)"
                              @pointerenter="thumbnails.showAnimatedThumbnail(item, $event)" @pointerleave="thumbnails.hideAnimatedThumbnail()"
                              @click="activateItem(index, $event)">
      
                      <!-- File preview -->
                      <GridItemContent>
      
                        <!-- Thumbnail -->
                        <img v-if="item.thumbnailUrl && !item.thumbnailPending" :src="item.thumbnailUrl" alt="" width="500" height="500" loading="lazy"
                             decoding="async" draggable="false" class="size-full object-cover"/>
      
                        <!-- Thumbnail Animated (if available) -->
                        <img
                          v-if="!item.thumbnailPending && thumbnails.canAnimateThumbnails && thumbnails.activeThumbnailUid === item.uid && item.thumbnailAnimatedUrl"
                          :key="item.thumbnailAnimatedUrl"
                          :src="item.thumbnailAnimatedUrl"
                          alt=""
                          decoding="async"
                          draggable="false"
                          :class="[
                              'pointer-events-none absolute inset-0 size-full object-cover',
                              { 'opacity-0': thumbnails.loadedAnimatedUrl !== item.thumbnailAnimatedUrl },
                          ]"
                          @load="() => { if (thumbnails.activeThumbnailUid === item.uid) thumbnails.loadedAnimatedUrl = item.thumbnailAnimatedUrl; }"
                          @error="() => { if (thumbnails.activeThumbnailUid === item.uid) thumbnails.hideAnimatedThumbnail(); }" />
      
                        <!-- Fallback Thumbnail -->
                        <div v-if="!item.thumbnailUrl || item.thumbnailPending" class="flex size-full items-center justify-center bg-surface-muted text-foreground-muted">
                          <div class="relative flex size-28 items-center justify-center">
      
                            <!-- Spinner/Loader surround Type Icon -->
                            <Spinner v-if="item.thumbnailPending" class="absolute inset-0 size-full text-primary motion-reduce:animate-none opacity-5"/>
      
                            <!-- Type Icon -->
                            <component :is="mediaIcons[item.type]" class="size-10"/>
                          </div>
                        </div>
                      </GridItemContent>
      
                    <!-- File selection and duration -->
                    <GridItemOverlay class="pointer-events-none">
      
                      <!-- Media Duration -->
                      <Badge v-if="item.durationFormatted" variant="ghost" class="absolute left-2 top-2">
                        {{ item.durationFormatted }}
                      </Badge>
      
                      <!-- Selection Checkbox -->
                      <Checkbox :model-value="selectedUids.includes(item.uid)" :class="[
                          'pointer-events-auto absolute top-3 right-3 size-6 bg-surface rounded-full transiiton-all duration-100',
                          {'opacity-0 group-hover/grid-item:opacity-100 transition-opacity group-focus-within/grid-item:opacity-100': !selectedUids.length},
                      ]" @click.stop="stopSelectionClick" @update:model-value="selection?.toggle(index)" />
                    </GridItemOverlay>
      
                      <!-- Filename -->
                      <GridItemLabel truncate class="flex items-center gap-2 w-full"> <Image v-if="item.type === 'image'" class="size-3 shrink-0"/> <Video v-if="item.type === 'video'" class="size-3 shrink-0"/> <Music v-if="item.type === 'audio'" class="size-3 shrink-0"/> <FileName class="w-full" optimize>{{ item.name }}</FileName> </GridItemLabel>
                </GridItem>
      
              </Grid>
                  </ContextMenuTrigger>
      
                  <ContextMenuContent v-if="contextItem" class="w-64">
      
                    <ContextMenuGroup v-if="selectedUids.length">
      
                      <!-- Label -->
                      <ContextMenuLabel>
                        Selected ({{ selectedUids.length }}) items
                      </ContextMenuLabel>
      
                      <!-- Separator -->
                      <ContextMenuSeparator/>
      
                      <!-- Download ZIP -->
                      <ContextMenuItem>
                        <Download/>
                        Download ZIP
                      </ContextMenuItem>
      
                      <!-- Delete -->
                      <ContextMenuItem variant="destructive" :disabled="deleteMultipleFilesAlertDialog.processing"
                                       @select="showDeleteMultipleFilesAlertDialog()">
                        <Trash2/>
                        Delete
                      </ContextMenuItem>
                    </ContextMenuGroup>
      
                      <!-- Label -->
                      <ContextMenuLabel v-if="!selectedUids.length">
                        <component :is="mediaIcons[contextItem.type]"/>
      
                        <!-- File name -->
                        <TruncateMiddle>{{ contextItem.name }}</TruncateMiddle>
                      </ContextMenuLabel>
      
                      <!-- Label -->
                      <ContextMenuLabel v-if="!selectedUids.length">
                        <Info/>
                        {{
                          [contextItem.extension.toUpperCase(), contextItem.sizeFormatted, contextItem.dimensions, contextItem.durationFormatted].filter(Boolean).join('\u00A0\u00A0·\u00A0\u00A0')
                        }}
                      </ContextMenuLabel>
      
                      <!-- Separator -->
                      <ContextMenuSeparator v-if="!selectedUids.length"/>
      
                      <!-- Copy To Clipboard -->
                      <ContextMenuSub v-if="!selectedUids.length && contextItem.type === 'image'">
                        <ContextMenuSubTrigger :disabled="copyImageToClipboard.processing">
      
                          <!-- Loading -->
                          <Spinner v-if="copyImageToClipboard.processing"/>
                          <Clipboard v-else/>
                          Copy To Clipboard
                        </ContextMenuSubTrigger>
      
                        <!-- Copy To Clipboard Menu -->
                        <ContextMenuSubContent class="w-72">
      
                          <!-- Copy To Clipboard Menu - Source -->
                          <ContextMenuItem :disabled="copyImageToClipboard.processing" @select="copyImageToClipboard.handle(contextItem, 'source')">
                            <component :is="mediaIcons[contextItem.type]" class="shrink-0"/>
                            Source
                            <template v-if="contextItem.dimensions">&nbsp;· &nbsp;{{ contextItem.dimensions }}</template>
                          </ContextMenuItem>
      
                          <!-- Separator -->
                          <ContextMenuSeparator v-if="contextItem.resolutions.length"/>
      
                          <!-- Copy To Clipboard Menu - Variants -->
                          <ContextMenuItem v-for="resolution in contextItem.resolutions" :key="resolution.value"
                                           :disabled="copyImageToClipboard.processing || contextItem.type !== 'image'"
                                           @select="copyImageToClipboard.handle(contextItem, resolution.value)">
                            <Image/>
                            {{ resolution.value.toUpperCase() }}&nbsp; · &nbsp;{{ resolution.width }} × {{ resolution.height }}
                          </ContextMenuItem>
                        </ContextMenuSubContent>
                      </ContextMenuSub>
      
                      <!-- Download -->
                      <ContextMenuSub v-if="!selectedUids.length">
                        <ContextMenuSubTrigger>
                          <Download/>
                          Download
                        </ContextMenuSubTrigger>
      
                        <!-- Download Menu -->
                        <ContextMenuSubContent class="w-80">
      
                          <!-- Download Menu - Source -->
                          <ContextMenuItem @select="downloadFile.submit(contextItem, 'original')">
                            <component :is="mediaIcons[contextItem.type]"/>
                            Source
                            <template v-if="contextItem.dimensions">
                              &nbsp; · &nbsp;
                              {{ contextItem.dimensions }}
                            </template>
                            &nbsp; · &nbsp;
                            {{ contextItem.extension.toUpperCase() }}
                          </ContextMenuItem>
      
                          <!-- Separator -->
                          <ContextMenuSeparator v-if="contextItem.resolutions.length"/>
      
                          <!-- Download Menu - Variants -->
                          <ContextMenuItem v-for="resolution in contextItem.resolutions" :key="`${resolution.value}-source`"
                                           @select="downloadFile.submit(contextItem, `${resolution.value}-source`)">
                            <Image/>
                            {{ resolution.value.toUpperCase() }}
                            &nbsp; · &nbsp;
                            {{ resolution.width }} × {{ resolution.height }}
                            &nbsp; · &nbsp;
                            {{ contextItem.extension.toUpperCase() }}
                          </ContextMenuItem>
      
                          <ContextMenuGroup v-if="contextItem.resolutions.length && !['jpg', 'jpeg'].includes(contextItem.extension.toLowerCase())">
      
                            <!-- Separator -->
                            <ContextMenuSeparator/>
      
                            <!-- Label -->
                            <ContextMenuLabel>JPG variants for max compatibility</ContextMenuLabel>
      
                            <!-- Context Menu Item -->
                            <ContextMenuItem v-for="resolution in contextItem.resolutions"
                                             :key="`${resolution.value}-jpg`" @select="downloadFile.submit(contextItem, `${resolution.value}-jpg`)">
                              <Image/>
                              {{ resolution.value.toUpperCase() }}
                              &nbsp; · &nbsp;
                              {{ resolution.width }} × {{ resolution.height }}
                              &nbsp; · &nbsp;
                              JPG
                            </ContextMenuItem>
                          </ContextMenuGroup>
                        </ContextMenuSubContent>
                      </ContextMenuSub>
      
                      <!-- Separator -->
                      <ContextMenuSeparator v-if="!selectedUids.length"/>
      
                      <!-- Delete -->
                      <ContextMenuItem v-if="!selectedUids.length" variant="destructive" :disabled="deleteFileAlertDialog.processing" @select="deleteFileAlertDialog.show({uid: contextItem.uid, name: contextItem.name})">
                        <Trash2/>
                        Delete
                      </ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenu>
                <div v-if="selectionMarquee" class="pointer-events-none absolute z-30 border border-primary bg-primary/15"
                    :style="{left: `${selectionMarquee.x}px`, top: `${selectionMarquee.y}px`, width: `${selectionMarquee.width}px`, height: `${selectionMarquee.height}px`}"/>
              </div>
            </PageSectionContent>
          </PageSection>
      
        </Page>
      
      </PreviewProvider>
  </div>

      <!-- This will permanently delete the file. This action cannot be undone. -->
        <AlertDialog
                :open="deleteFileAlertDialog.isOpen"
                :dismissible="!deleteFileAlertDialog.processing"
                :processing="deleteFileAlertDialog.processing"
                @update:open="open => { if (!deleteFileAlertDialog.processing) deleteFileAlertDialog.setOpen(open); }">
          <AlertDialogContent>
            <AlertDialogHeader class="min-w-0">
              <AlertDialogTitle class="flex min-w-0 items-center justify-center"> <span class="shrink-0">Delete&nbsp;</span> <FileName optimize class="max-w-56">"{{ deleteFileAlertDialog.name }}"</FileName> <span class="shrink-0">?</span> </AlertDialogTitle>
              <AlertDialogDescription> This will permanently delete the file. <br> This action cannot be undone. </AlertDialogDescription>
            </AlertDialogHeader>
      
            <AlertDialogFooter>
      
              <!-- Cancel -->
              <AlertDialogCancel type="button" variant="outline" :disabled="deleteFileAlertDialog.processing">
                <X/>
                Cancel
              </AlertDialogCancel>
      
              <!-- Delete -->
              <AlertDialogAction as-child variant="destructive" @click.prevent="deleteFileAlertDialog.handleSubmit()">
      
                <!-- Filter uploads -->
                <Button size="default" type="button" variant="destructive" :loading="deleteFileAlertDialog.processing">
                  <Trash2/>
                  Delete
                </Button>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      
        <!-- This will permanently delete the selected assets. This action cannot be undone. -->
        <AlertDialog
                :open="deleteMultipleFilesAlertDialog.isOpen"
                :dismissible="!deleteMultipleFilesAlertDialog.processing"
                :processing="deleteMultipleFilesAlertDialog.processing"
                @update:open="open => { if (!deleteMultipleFilesAlertDialog.processing) deleteMultipleFilesAlertDialog.setOpen(open); }">
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete {{ deleteMultipleCount }} selected {{ deleteMultipleCount === 1 ? 'asset' : 'assets' }}?</AlertDialogTitle>
              <AlertDialogDescription> This will permanently delete the selected assets. <br> This action cannot be undone. </AlertDialogDescription>
            </AlertDialogHeader>
      
            <AlertDialogFooter>
      
              <!-- Cancel -->
              <AlertDialogCancel type="button" variant="outline" :disabled="deleteMultipleFilesAlertDialog.processing">
                <X/>
                Cancel
              </AlertDialogCancel>
      
              <!-- Delete -->
              <AlertDialogAction as-child variant="destructive" @click.prevent="deleteMultipleFilesAlertDialog.handleSubmit()">
      
                <!-- Delete -->
                <Button size="default" type="button" variant="destructive" :loading="deleteMultipleFilesAlertDialog.processing">
                  <Trash2/>
                  Delete
                </Button>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
</template>
