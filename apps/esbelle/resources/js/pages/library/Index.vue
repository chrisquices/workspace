<script setup lang="ts">
import {Head, usePoll} from '@inertiajs/vue3';
import {Clipboard, Download, FolderInput, Heart, Image, Info, Music, Trash2, Upload, Video, WandSparkles, X,} from '@lucide/vue';
import {computed, reactive, markRaw, onBeforeUnmount, onMounted, ref, shallowRef, watch} from 'vue';
import {toast} from 'vue-sonner';
import {useEventListener, useMediaQuery} from '@vueuse/core';
import {copyImageToClipboard as packageCopyImageToClipboard, canCopyImageToClipboard,} from '@/lib/clipboard';
import {toastFirstValidationError, useInertiaHelperForm} from 'workspace-packages/inertia-helper';
import {createSelection, type SelectionRect} from 'workspace-packages/ui-engines/selection';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from 'workspace-packages/ui/alert-dialog';
import {Badge} from 'workspace-packages/ui/badge';
import {Button} from 'workspace-packages/ui/button';
import {ButtonGroup} from 'workspace-packages/ui/button-group';
import {Checkbox} from 'workspace-packages/ui/checkbox';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from 'workspace-packages/ui/context-menu';
import {Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from 'workspace-packages/ui/empty';
import {Grid, GridItem, GridItemContent, GridItemLabel, GridItemOverlay} from 'workspace-packages/ui/grid';
import {
  Page, PageSection, PageSectionContent, PageSectionHeading,
  PageSectionHeadingActions, PageSectionHeadingTitle,
} from 'workspace-packages/ui/page';
import {Slider} from 'workspace-packages/ui/slider';
import {Spinner} from 'workspace-packages/ui/spinner';
import {TruncateMiddle} from 'workspace-packages/ui/truncate-middle';
import FileController from '@/actions/App/Http/Controllers/FileController';
import UploadController from '@/actions/App/Http/Controllers/UploadController';
import {Dropzone, DropzoneOverlay, DropzoneProvider} from '@/components/Dropzone';
import {usePreview} from '@/components/Preview';
import {UploadPanel, type UploadFile} from '@/components/Upload';
import {mediaIcons} from '@/lib/media';
import type {LibraryExportFormat, LibraryItem} from '@/types/library';

const props = defineProps<{
  libraryItems: LibraryItem[];
  albumPath?: { label: string; href?: string }[];
}>();

onBeforeUnmount(() => {
  upload.pendingUploads.length = 0;
  upload.uploadForm.cancel();
  selection.value?.destroy();
});

// region --- Thumbnails -----------------------------------------------------------------------------------------------------------------------------
const thumbnails = reactive({
  loadedAnimatedUrl: null as string | null,
  activeThumbnailUid: null as string | null,
  canAnimateThumbnails: useMediaQuery('(hover: hover) and (prefers-reduced-motion: no-preference)'),
  thumbnailSize: [12],

  showAnimatedThumbnail(item: LibraryItem, event: PointerEvent): void {
    if (!this.canAnimateThumbnails || event.pointerType === 'touch' || !item.thumbnailAnimatedUrl) return;

    this.activeThumbnailUid = item.uid;
    this.loadedAnimatedUrl = null;
  },

  hideAnimatedThumbnail(): void {
    this.activeThumbnailUid = null;
    this.loadedAnimatedUrl = null;
  },
});

watch(() => thumbnails.canAnimateThumbnails, () => thumbnails.hideAnimatedThumbnail());

// endregion

// region --- Pending Thumbnails ---------------------------------------------------------------------------------------------------------------------
// TODO Replace entire flow with laravel reverb
const pendingThumbnails = reactive({
  hasPendingThumbnails: computed(() => props.libraryItems.some(item => item.thumbnailPending)),
  thumbnailPoll: usePoll(2000, {only: ['libraryItems']}, {autoStart: false}),

  startPolling(): void {
    onMounted(() => {
      if (this.hasPendingThumbnails) this.thumbnailPoll.start();
    });

    watch(() => this.hasPendingThumbnails, pending => pending ? this.thumbnailPoll.start() : this.thumbnailPoll.stop());
  },
});

pendingThumbnails.startPolling();

// endregion

// region --- Selection ------------------------------------------------------------------------------------------------------------------------------
const selection = shallowRef<ReturnType<typeof createSelection<string>>>();
const selectionGrid = shallowRef<InstanceType<typeof Grid> | null>(null);
const selectionMarquee = shallowRef<SelectionRect | null>(null);
const selectedUids = ref<string[]>([]);
const allSelected = computed(() => props.libraryItems.length > 0 && selectedUids.value.length === props.libraryItems.length);

watch([() => props.libraryItems.map(item => item.uid), () => selectionGrid.value?.$el as HTMLElement | undefined], ([uids, container], [previousUids = [], previousContainer]) => {
  if (selection.value && container === previousContainer && uids.length === previousUids.length && uids.every((uid, index) => uid === previousUids[index])) return;

  const previous = selection.value?.getState();
  const selected = new Set(previous?.selected);
  const focused = previous?.focused == null ? -1 : uids.indexOf(previousUids[previous.focused]);

  selection.value?.destroy();

  selection.value = createSelection<string>({
    element: container ?? null,
    config: {
      count: uids.length,
      getItemKey: index => uids[index],
      mode: 'multi',
      itemSelector: '[data-slot="grid-item"]',
      onChange: state => {
        selectedUids.value = state.selected;
        selectionMarquee.value = state.marquee;
      },
      onEnter: ({state}) => {
        if (state.focused !== null) activateItem(state.focused);
      },
      onFocusRequest: ({index}) => container?.querySelectorAll<HTMLElement>('[data-slot="grid-item"]')[index]?.focus(),
    },
  });

  uids.forEach((uid, index) => {
    if (selected.has(uid)) selection.value?.toggle(index);
  });

  selection.value.setFocused(focused < 0 ? null : focused);
}, {immediate: true, flush: 'post'});

useEventListener('keydown', (event: KeyboardEvent) => {
  if (event.defaultPrevented || event.altKey || event.shiftKey || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'a') return;
  if (!selection.value || !props.libraryItems.length) return;

  const target = event.target;

  if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"], [role="searchbox"], [role="combobox"]'))) return;
  if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"]')) return;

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

// region --- Dropzone -------------------------------------------------------------------------------------------------------------------------------
const dropzone = ref<InstanceType<typeof DropzoneProvider> | null>(null);

// endregion

// region --- Preview --------------------------------------------------------------------------------------------------------------------------------
const preview = usePreview();

function showPreview(item: LibraryItem) {
  thumbnails.hideAnimatedThumbnail();
  preview.open(() => props.libraryItems, item.uid);
}

// endregion

// region --- Upload File ----------------------------------------------------------------------------------------------------------------------------
type LibraryUploadFile = UploadFile & { file: globalThis.File };

const upload = reactive({
  files: [] as LibraryUploadFile[],
  pendingUploads: [] as LibraryUploadFile[],

  cancel(id: string): void {
    this.pendingUploads = this.pendingUploads.filter(file => file.id !== id);
    this.files = this.files.filter(file => file.id !== id);

    if (this.uploadForm.processing && this.uploadForm.clientId === id) this.uploadForm.cancel();
  },

  retry(id: string): void {
    const file = this.files.find(file => file.id === id && file.state === 'failed');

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
        id: Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join(''),
        file,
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

  uploadForm: useInertiaHelperForm({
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
          onProgress: progress => {
            item.progress = progress?.percentage ?? 0;
          },
          onSuccess: () => {
            item.state = 'completed';
            item.progress = 100;
          },
          onError: errors => {
            item.state = 'failed';
            item.error = Object.values(errors)[0];
            toastFirstValidationError(errors);
          },
          onHttpException: () => {
            item.state = 'failed';
            item.error = 'Upload failed. Please try again.';
            toast.error(item.error);
            return false;
          },
          onNetworkError: () => {
            item.state = 'failed';
            item.error = 'Connection lost. Please try again.';
            toast.error(item.error);
            return false;
          },
          onCancel: () => {
            upload.files = upload.files.filter(file => file.id !== item.id);
          },
          onFinish: () => {
            this.file = null;
            this.handleSubmit();
          },
        });
      },
    },
  }),
});

// endregion

// region --- Delete File ----------------------------------------------------------------------------------------------------------------------------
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
        onSuccess: () => this.hide(),
        onError: toastFirstValidationError,
      });
    },
  },
});

// endregion

// region --- Delete Multiple Files -----------------------------------------------------------------------------------------------------------------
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
        onSuccess: () => this.hide(),
        onError: errors => {
          const remainingUids = new Set(props.libraryItems.map(item => item.uid));
          this.uids = this.uids.filter(uid => remainingUids.has(uid));
          toastFirstValidationError(errors);

          if (this.uids.length) {
            deleteMultipleCount.value = this.uids.length;
          } else {
            this.hide();
          }
        },
      });
    },
  },
});

function showDeleteMultipleFilesAlertDialog(): void {
  if (deleteMultipleFilesAlertDialog.processing || !selectedUids.value.length) return;

  const uids = [...selectedUids.value];
  deleteMultipleCount.value = uids.length;
  deleteMultipleFilesAlertDialog.clearErrors();
  deleteMultipleFilesAlertDialog.show({uids});
}

// endregion

// region --- Download File --------------------------------------------------------------------------------------------------------------------------
const downloadFile = reactive({
  submit(item: LibraryItem, format: 'original' | `${LibraryItem['resolutions'][number]['value']}-${'source' | 'png' | 'jpg'}`): void {
    window.location.assign(FileController.download(item.uid, {query: {format}}).url);
  },
});

// endregion

// region --- Copy Image To Clipboard ----------------------------------------------------------------------------------------------------------------
const copyImageToClipboard = reactive({
  processing: false,

  async handle(item: LibraryItem, format: LibraryExportFormat): Promise<void> {
    if (this.processing || item.type !== 'image') return;
    if (!canCopyImageToClipboard()) return;

    try {
      this.processing = true;

      await packageCopyImageToClipboard(FileController.download(item.uid, {query: {format}}).url);

      toast.success('Copied to clipboard.');
    } catch {
      toast.error('Unable to copy to clipboard.');
    } finally {
      this.processing = false;
    }
  },
});

// endregion
</script>

<template>
  <Head title="Library"/>

  <!-- Library Dropzone -->
  <DropzoneProvider ref="dropzone" @files-added="upload.addFiles($event)" @error="error => toast.error(error.message)">
    <DropzoneOverlay>
      <Dropzone/>
    </DropzoneOverlay>
  </DropzoneProvider>

  <UploadPanel v-if="upload.files.length" :files="upload.files" @cancel="upload.cancel($event)" @retry="upload.retry($event)"/>

  <Page class="relative flex flex-1 flex-col pb-4">

    <!-- Library Page -->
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
            leave-to-class="opacity-0"
          >
            <div v-if="selectedUids.length" key="selection-actions" class="flex max-w-full flex-wrap items-center gap-2"
                 role="group" aria-label="Selected media actions" :inert="!selectedUids.length">
              <span class="px-2 text-sm font-medium" role="status">{{ selectedUids.length }} selected</span>

              <!-- Deselect All -->
              <Button v-if="allSelected" variant="ghost" size="sm" @click="selection?.clear()">Deselect All</Button>

              <!-- Select All -->
              <Button v-else variant="ghost" size="sm" @click="selection?.selectAll()">Select All</Button>

              <!-- Selected Media Actions -->
              <ButtonGroup aria-label="Bulk actions">

                <!-- Move -->
                <Button variant="outline" size="sm">
                  <FolderInput aria-hidden="true"/>
                  <span class="sr-only sm:not-sr-only">Move</span>
                </Button>

                <!-- Favorite -->
                <Button variant="outline" size="sm">
                  <Heart aria-hidden="true"/>
                  <span class="sr-only sm:not-sr-only">Favorite</span>
                </Button>

                <!-- Download -->
                <Button variant="outline" size="sm">
                  <Download aria-hidden="true"/>
                  <span class="sr-only sm:not-sr-only">Download</span>
                </Button>

                <!-- Delete -->
                <Button variant="outline" size="sm" class="text-destructive" :disabled="deleteMultipleFilesAlertDialog.processing"
                        @click="showDeleteMultipleFilesAlertDialog()">
                  <Trash2 aria-hidden="true"/>
                  <span class="sr-only sm:not-sr-only">Delete</span>
                </Button>
              </ButtonGroup>

              <!-- Clear Selection -->
              <Button variant="ghost" size="icon-sm" aria-label="Clear selection" @click="selection?.clear()">
                <X aria-hidden="true"/>
              </Button>
            </div>
            <div v-else key="library-actions" class="flex items-center gap-2" :inert="selectedUids.length > 0">

              <!-- Thumbnail Size -->
              <Slider v-model="thumbnails.thumbnailSize" :min="8" :max="20" :step="1" size="sm" class="w-32 min-w-16" aria-label="Thumbnail size"/>

              <!-- Upload Asset -->
              <Button @click="dropzone?.openFilePicker()">
                <Upload aria-hidden="true"/>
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
              <Image aria-hidden="true" class="size-10"/>
            </EmptyMedia>
            <EmptyTitle>Your Library is empty</EmptyTitle>
            <EmptyDescription>Upload assets to get started.</EmptyDescription>
          </EmptyHeader>
        </Empty>

        <Grid v-else ref="selectionGrid" as="ul" :item-size="`${thumbnails.thumbnailSize[0]}rem`" class="relative select-none" tabindex="0"
              aria-label="Library media">
          <ContextMenu v-for="(item, index) in libraryItems" :key="item.uid">
            <ContextMenuTrigger as="li" tabindex="-1" class="group/grid-item relative" @focusin="selection?.setFocused(index)">
              <GridItem as="button" interactive :aria-label="item.name"
                        :aria-pressed="selectedUids.length ? selectedUids.includes(item.uid) : undefined"
                        :selected="selectedUids.includes(item.uid)"
                        @pointerenter="thumbnails.showAnimatedThumbnail(item, $event)" @pointerleave="thumbnails.hideAnimatedThumbnail()"
                        @click="activateItem(index, $event)">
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
                    aria-hidden="true"
                    decoding="async"
                    draggable="false"
                    class="pointer-events-none absolute inset-0 size-full object-cover"
                    :class="{ 'opacity-0': thumbnails.loadedAnimatedUrl !== item.thumbnailAnimatedUrl }"
                    @load="() => { if (thumbnails.activeThumbnailUid === item.uid) thumbnails.loadedAnimatedUrl = item.thumbnailAnimatedUrl; }"
                    @error="() => { if (thumbnails.activeThumbnailUid === item.uid) thumbnails.hideAnimatedThumbnail(); }"
                  />

                  <!-- Fallback Thumbnail -->
                  <div v-else class="flex size-full items-center justify-center bg-surface-muted text-foreground-muted">
                    <div class="relative flex size-28 items-center justify-center">

                      <!-- Spinner/Loader surround Type Icon -->
                      <Spinner v-if="item.thumbnailPending" class="absolute inset-0 size-full text-primary motion-reduce:animate-none opacity-5"/>

                      <!-- Type Icon -->
                      <component :is="mediaIcons[item.type]" class="size-10" aria-hidden="true"/>
                    </div>
                  </div>
                </GridItemContent>

                <!-- Filename -->
                <GridItemLabel truncate class="flex items-center gap-2 w-full">
                  <Image v-if="item.type === 'image'" aria-hidden="true" class="size-3 shrink-0"/>
                  <Video v-if="item.type === 'video'" aria-hidden="true" class="size-3 shrink-0"/>
                  <Music v-if="item.type === 'audio'" aria-hidden="true" class="size-3 shrink-0"/>
                  <TruncateMiddle class="w-full" optimize>{{ item.name }}</TruncateMiddle>
                </GridItemLabel>
              </GridItem>

              <!-- This overlay goes outside of GridItem because the <Checkbox/> renders a button and GridItem also renders as a button (as="button"), causing hydration mismatch -->
              <GridItemOverlay class="pointer-events-none">

                <!-- Media Duration -->
                <Badge v-if="item.durationFormatted" variant="ghost" class="absolute left-2 top-2">
                  {{ item.durationFormatted }}
                </Badge>

                <!-- Selection Checkbox -->
                <Checkbox :model-value="selectedUids.includes(item.uid)" :aria-label="`Select ${item.name}`"
                          class="pointer-events-auto absolute top-3 right-3 size-6 bg-surface rounded-full transiiton-all duration-100"
                          :class="{'opacity-0 group-hover/grid-item:opacity-100 transition-opacity group-focus-within/grid-item:opacity-100': !selectedUids.length}"
                          @click.stop @update:model-value="selection?.toggle(index)"
                />
              </GridItemOverlay>
            </ContextMenuTrigger>

            <ContextMenuContent class="w-64">
              <template v-if="selectedUids.length">

                <!-- Label -->
                <ContextMenuLabel>Selected ({{ selectedUids.length }}) items</ContextMenuLabel>

                <!-- Separator -->
                <ContextMenuSeparator/>

                <!-- Download ZIP -->
                <ContextMenuItem>
                  <Download aria-hidden="true"/>
                  Download ZIP
                </ContextMenuItem>

                <!-- Delete -->
                <ContextMenuItem variant="destructive" :disabled="deleteMultipleFilesAlertDialog.processing"
                                 @select="showDeleteMultipleFilesAlertDialog()">
                  <Trash2 aria-hidden="true"/>
                  Delete
                </ContextMenuItem>
              </template>
              <template v-else>

                <!-- Label -->
                <ContextMenuLabel>
                  <component :is="mediaIcons[item.type]" aria-hidden="true"/>
                  <TruncateMiddle>{{ item.name }}</TruncateMiddle>
                </ContextMenuLabel>

                <!-- Info -->
                <ContextMenuLabel>
                  <Info aria-hidden="true"/>
                  {{
                    [item.extension.toUpperCase(), item.sizeFormatted, item.dimensions, item.durationFormatted].filter(Boolean).join('\u00A0\u00A0·\u00A0\u00A0')
                  }}
                </ContextMenuLabel>

                <!-- Separator -->
                <ContextMenuSeparator/>

                <!-- Open in Studio -->
                <ContextMenuItem>
                  <WandSparkles class=" stroke-[2.5px]" aria-hidden="true"/>
                  Open in Studio
                </ContextMenuItem>

                <!-- Copy To Clipboard -->
                <ContextMenuSub v-if="item.type === 'image'">
                  <ContextMenuSubTrigger :disabled="copyImageToClipboard.processing">
                    <Spinner v-if="copyImageToClipboard.processing" aria-hidden="true"/>
                    <Clipboard v-else aria-hidden="true"/>
                    Copy To Clipboard
                  </ContextMenuSubTrigger>

                  <!-- Copy To Clipboard Menu -->
                  <ContextMenuSubContent class="w-72">

                    <!-- Copy To Clipboard Menu - Source -->
                    <ContextMenuItem :disabled="copyImageToClipboard.processing" @select="copyImageToClipboard.handle(item, 'source')">
                      <component :is="mediaIcons[item.type]" class="shrink-0" aria-hidden="true"/>
                      Source
                      <template v-if="item.dimensions">&nbsp;· &nbsp;{{ item.dimensions }}</template>
                    </ContextMenuItem>

                    <!-- Separator -->
                    <ContextMenuSeparator v-if="item.resolutions.length"/>

                    <!-- Copy To Clipboard Menu - Variants -->
                    <ContextMenuItem v-for="resolution in item.resolutions" :key="resolution.value"
                                     :disabled="copyImageToClipboard.processing || item.type !== 'image'"
                                     @select="copyImageToClipboard.handle(item, resolution.value)">
                      <Image aria-hidden="true"/>
                      {{ resolution.value.toUpperCase() }}&nbsp; · &nbsp;{{ resolution.width }} × {{ resolution.height }}
                    </ContextMenuItem>
                  </ContextMenuSubContent>
                </ContextMenuSub>

                <!-- Download -->
                <ContextMenuSub>
                  <ContextMenuSubTrigger>
                    <Download aria-hidden="true"/>
                    Download
                  </ContextMenuSubTrigger>

                  <!-- Download Menu -->
                  <ContextMenuSubContent class="w-80">

                    <!-- Download Menu - Source -->
                    <ContextMenuItem @select="downloadFile.submit(item, 'original')">
                      <component :is="mediaIcons[item.type]" aria-hidden="true"/>
                      Source
                      <template v-if="item.dimensions">
                        &nbsp; · &nbsp;
                        {{ item.dimensions }}
                      </template>
                      &nbsp; · &nbsp;
                      {{ item.extension.toUpperCase() }}
                    </ContextMenuItem>

                    <!-- Separator -->
                    <ContextMenuSeparator v-if="item.resolutions.length"/>

                    <!-- Download Menu - Variants -->
                    <ContextMenuItem v-for="resolution in item.resolutions" :key="`${resolution.value}-source`"
                                     @select="downloadFile.submit(item, `${resolution.value}-source`)">
                      <Image aria-hidden="true"/>
                      {{ resolution.value.toUpperCase() }}
                      &nbsp; · &nbsp;
                      {{ resolution.width }} × {{ resolution.height }}
                      &nbsp; · &nbsp;
                      {{ item.extension.toUpperCase() }}
                    </ContextMenuItem>

                    <template v-if="item.resolutions.length && !['jpg', 'jpeg'].includes(item.extension.toLowerCase())">

                      <!-- Separator -->
                      <ContextMenuSeparator/>

                      <!-- Info -->
                      <ContextMenuLabel>
                        JPG variants for max compatibility
                      </ContextMenuLabel>

                      <ContextMenuItem v-for="resolution in item.resolutions"
                                       :key="`${resolution.value}-jpg`" @select="downloadFile.submit(item, `${resolution.value}-jpg`)">
                        <Image aria-hidden="true"/>
                        {{ resolution.value.toUpperCase() }}
                        &nbsp; · &nbsp;
                        {{ resolution.width }} × {{ resolution.height }}
                        &nbsp; · &nbsp;
                        JPG
                      </ContextMenuItem>
                    </template>
                  </ContextMenuSubContent>
                </ContextMenuSub>

                <!-- Separator -->
                <ContextMenuSeparator/>

                <!-- Delete -->
                <ContextMenuItem variant="destructive" :disabled="deleteFileAlertDialog.processing"
                                 @select="deleteFileAlertDialog.show({uid: item.uid, name: item.name})">
                  <Trash2 aria-hidden="true"/>
                  Delete
                </ContextMenuItem>
              </template>
            </ContextMenuContent>
          </ContextMenu>

          <li v-if="selectionMarquee" aria-hidden="true" class="pointer-events-none absolute z-30 border border-primary bg-primary/15"
              :style="{left: `${selectionMarquee.x}px`, top: `${selectionMarquee.y}px`, width: `${selectionMarquee.width}px`, height: `${selectionMarquee.height}px`}"/>
        </Grid>
      </PageSectionContent>
    </PageSection>

  </Page>

  <!-- Delete File Alert Dialog -->
  <AlertDialog
    :open="deleteFileAlertDialog.isOpen"
    @update:open="open => { if (!deleteFileAlertDialog.processing) deleteFileAlertDialog.setOpen(open); }"
  >
    <AlertDialogContent>
      <AlertDialogHeader class="min-w-0">
        <AlertDialogTitle class="flex min-w-0 items-center justify-center">
          <span class="shrink-0">Delete&nbsp;</span>
          <TruncateMiddle optimize class="max-w-56">"{{ deleteFileAlertDialog.name }}"</TruncateMiddle>
          <span class="shrink-0">?</span>
        </AlertDialogTitle>
        <AlertDialogDescription>
          This will permanently delete the file.
          <br>
          This action cannot be undone.
        </AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>

        <!-- Cancel -->
        <AlertDialogCancel type="button" variant="outline" :disabled="deleteFileAlertDialog.processing">
          <X aria-hidden="true"/>
          Cancel
        </AlertDialogCancel>

        <!-- Delete -->
        <AlertDialogAction as-child variant="destructive" @click.prevent="deleteFileAlertDialog.handleSubmit()">
          <Button type="button" variant="destructive" :loading="deleteFileAlertDialog.processing">
            <Trash2 aria-hidden="true"/>
            Delete
          </Button>
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>

  <!-- Delete Multiple Files Alert Dialog -->
  <AlertDialog
    :open="deleteMultipleFilesAlertDialog.isOpen"
    @update:open="open => { if (!deleteMultipleFilesAlertDialog.processing) deleteMultipleFilesAlertDialog.setOpen(open); }"
  >
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Delete {{ deleteMultipleCount }} selected {{ deleteMultipleCount === 1 ? 'asset' : 'assets' }}?</AlertDialogTitle>
        <AlertDialogDescription>
          This will permanently delete the selected assets.
          <br>
          This action cannot be undone.
        </AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>

        <!-- Cancel -->
        <AlertDialogCancel type="button" variant="outline" :disabled="deleteMultipleFilesAlertDialog.processing">
          <X aria-hidden="true"/>
          Cancel
        </AlertDialogCancel>

        <!-- Delete -->
        <AlertDialogAction as-child variant="destructive" @click.prevent="deleteMultipleFilesAlertDialog.handleSubmit()">

          <!-- Delete -->
          <Button type="button" variant="destructive" :loading="deleteMultipleFilesAlertDialog.processing">
            <Trash2 aria-hidden="true"/>
            Delete
          </Button>
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
