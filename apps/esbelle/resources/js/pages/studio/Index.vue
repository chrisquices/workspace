<script setup lang="ts">
import {Head} from '@inertiajs/vue3';
import {
  Bandage,
  Blend,
  Bot,
  Box,
  BrushCleaning,
  Clock,
  Crop,
  Download,
  Ellipsis,
  Eraser,
  Expand,
  FileImage,
  FlipHorizontal,
  Folder,
  FolderOpen,
  Hand,
  History,
  Image,
  ImagePlus,
  ImageOff,
  Lasso,
  Layers,
  ListFilter,
  Maximize,
  Move,
  Paintbrush,
  PaintBucket,
  Pencil,
  Pipette,
  Plus,
  Redo2,
  RotateCw,
  Ruler,
  Save,
  Scaling,
  ScanFace,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Spline,
  SquareDashed,
  Stamp,
  Undo2,
  WandSparkles,
  ZoomIn,
  ZoomOut,
} from '@lucide/vue';
import {computed, reactive, onBeforeUnmount, ref, shallowRef, watch} from 'vue';
import {createDropzone} from 'workspace-packages/ui-engines/dropzone';
import type {DropzoneEngine} from 'workspace-packages/ui-engines/dropzone';
import {createImage} from 'workspace-packages/ui-engines/image';
import type {ImageEngine, ImageLayerSource, ImageState} from 'workspace-packages/ui-engines/image';
import {Button} from 'workspace-packages/ui/button';
import {Caption} from 'workspace-packages/ui/caption';
import {Checkbox} from 'workspace-packages/ui/checkbox';
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from 'workspace-packages/ui/dropdown-menu';
import {Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from 'workspace-packages/ui/empty';
import {FieldError} from 'workspace-packages/ui/field';
import {Label} from 'workspace-packages/ui/label';
import {Page} from 'workspace-packages/ui/page';
import {ResizableHandle, ResizablePanel, ResizablePanelGroup} from 'workspace-packages/ui/resizable';
import {ScrollArea} from 'workspace-packages/ui/scroll-area';
import {Separator} from 'workspace-packages/ui/separator';
import {Sidebar} from 'workspace-packages/ui/sidebar';
import {Tooltip, TooltipContent, TooltipTrigger} from 'workspace-packages/ui/tooltip';
import FileController from '@/actions/App/Http/Controllers/FileController';
import StudioController from '@/actions/App/Http/Controllers/StudioController';
import {FilePickerDialog} from '@/components/FilePickerDialog';
import type {FilePickerItem, FilePickerNode} from '@/components/FilePickerDialog';
import type {LibraryItem} from '@/types/library';
import NewProjectDialog from './partials/NewProjectDialog.vue';
import Canvas from './partials/Canvas.vue';
import {imageExtensions, projectPresets} from './project';
import type {ProjectSettings, StudioImageSource, StudioProject} from './project';

const project = shallowRef<StudioProject | null>(null);
const imageState = shallowRef<ImageState | null>(null);
const imageViewport = ref<HTMLElement | null>(null);
const newProjectDialog = ref<InstanceType<typeof NewProjectDialog> | null>(null);
type Album = {uid: string; name: string; children: Album[]};
type PickerResponse = {recent: LibraryItem[]; library: {albums: Album[]; items: LibraryItem[]}};
const initialFiles = shallowRef<File[]>([]);
const launcherTarget = ref<HTMLElement | null>(null);
const draggingOver = ref(false);
const canvasScale = ref(100);
const imageUrls = new Set<string>();
let importDropzone: DropzoneEngine | null = null;
let imageEngine: ImageEngine | null = null;
let unsubscribeImage: (() => void) | null = null;
let imageRequest: AbortController | null = null;
let pickerRequest: AbortController | null = null;
let disposed = false;

const openImage = reactive({
  isOpen: false,
  items: [] as LibraryItem[],
  albums: [] as Album[],
  loading: false,
  loadError: '',
  processing: false,
  error: '',

  handleSubmit(files: File[] = []): void {
    if (this.processing) return;

    this.hide();
    this.error = '';
    initialFiles.value = files;
    this.isOpen = true;
  },

  hide(): void {
    pickerRequest?.abort();
    pickerRequest = null;
    this.isOpen = false;
    this.loading = false;
    this.items = [];
    this.loadError = '';
    initialFiles.value = [];
  },

  async load(id: string): Promise<void> {
    pickerRequest?.abort();

    // Temporary folders are empty and do not request real library data.
    if (id.startsWith('placeholder:')) {
      pickerRequest = null;
      this.items = [];
      this.loading = false;
      this.loadError = '';

      return;
    }

    const controller = new AbortController();
    pickerRequest = controller;
    this.items = [];
    this.loading = true;
    this.loadError = '';

    try {
      const response = await fetch(StudioController.getFilePickerData({query: {type: 'image'}}).url, {
        signal: controller.signal,
        headers: {Accept: 'application/json'},
      });

      if (!response.ok) throw new Error('Unable to load files.');

      const {data}: {data: PickerResponse} = await response.json();

      if (pickerRequest !== controller || controller.signal.aborted) return;

      this.albums = data.library.albums;
      this.items = id === 'recent' ? data.recent : data.library.items;
    } catch {
      if (pickerRequest === controller && !controller.signal.aborted) {
        this.loadError = 'Could not load these files. Please try again.';
      }
    } finally {
      if (pickerRequest === controller) this.loading = false;
    }
  },

  async submit(selection: string[], files: File[]): Promise<void> {
    const sources: StudioImageSource[] = files.length
      ? files
      : selection.map(id => this.items.find(item => item.uid === id)).filter((item): item is LibraryItem => Boolean(item));

    if (this.processing || project.value || !sources.length) return;

    this.processing = true;
    this.error = '';
    const controller = new AbortController();
    imageRequest = controller;
    const layers: StudioProject['layers'] = [];
    const pendingUrls: string[] = [];
    let opened = false;

    try {
      for (const source of sources) {
        let file: File;

        if (source instanceof File) {
          file = source;
        } else {
          const response = await fetch(FileController.show(source.uid).url, {signal: controller.signal});

          if (!response.ok) throw new Error('Unable to load the source image.');

          file = new File([await response.blob()], source.name, {type: source.mimeType});
        }

        if (disposed) return;

        const url = URL.createObjectURL(file);
        pendingUrls.push(url);
        imageUrls.add(url);
        const image = new window.Image();
        image.src = url;
        await image.decode();

        if (disposed) return;
        if (!image.naturalWidth || !image.naturalHeight) throw new Error('Invalid image dimensions.');

        layers.push({name: file.name, file, url, image});
      }

      const {file, image} = layers[0];

      // Studio owns placement: the first image sets the canvas, and each source keeps its native size.
      project.value = {
        name: file.name,
        width: image.naturalWidth,
        height: image.naturalHeight,
        background: file.type === 'image/jpeg' ? 'white' : 'transparent',
        color: '#ffffff',
        format: file.type === 'image/jpeg' ? 'jpg' : 'png',
        extension: file.name.includes('.') ? file.name.split('.').pop()!.toUpperCase() : 'IMAGE',
        layers,
      };
      opened = true;
      this.hide();
    } catch {
      if (!disposed) this.error = 'The selected images could not be opened. Check that they are available and supported, then try again.';
    } finally {
      this.processing = false;
      imageRequest = null;

      if (!opened) {
        for (const url of pendingUrls) {
          URL.revokeObjectURL(url);
          imageUrls.delete(url);
        }
      }
    }
  },
});

function albumNodes(albums: Album[]): FilePickerNode[] {
  return albums.map(album => ({id: `album:${album.uid}`, label: album.name, icon: Folder, children: albumNodes(album.children)}));
}

// Temporary folders for previewing two levels of library navigation.
const placeholderLibraryNodes: FilePickerNode[] = [
  {
    id: 'placeholder:photos', label: 'Photos', icon: Folder, defaultOpen: true,
    children: [
      {id: 'placeholder:photos/portraits', label: 'Portraits', icon: Folder},
      {id: 'placeholder:photos/travel', label: 'Travel', icon: Folder},
      {id: 'placeholder:photos/products', label: 'Products', icon: Folder},
    ],
  },
  {
    id: 'placeholder:projects', label: 'Projects', icon: Folder, defaultOpen: true,
    children: [
      {id: 'placeholder:projects/website', label: 'Website', icon: Folder},
      {id: 'placeholder:projects/campaign', label: 'Campaign', icon: Folder},
    ],
  },
  {
    id: 'placeholder:videos', label: 'Videos', icon: Folder, defaultOpen: true,
    children: [
      {id: 'placeholder:videos/clips', label: 'Clips', icon: Folder},
      {id: 'placeholder:videos/interviews', label: 'Interviews', icon: Folder},
      {id: 'placeholder:videos/reels', label: 'Reels', icon: Folder},
      {id: 'placeholder:videos/exports', label: 'Exports', icon: Folder},
    ],
  },
  {
    id: 'placeholder:music', label: 'Music', icon: Folder, defaultOpen: true,
    children: [
      {id: 'placeholder:music/soundtracks', label: 'Soundtracks', icon: Folder},
    ],
  },
  {id: 'placeholder:archive', label: 'Archive', icon: Folder},
];

const pickerNodes = computed<FilePickerNode[]>(() => [
  {id: 'recent', label: 'Recent Files', icon: Clock},
  ...albumNodes(openImage.albums),
  ...placeholderLibraryNodes,
]);
const pickerItems = computed<FilePickerItem[]>(() => openImage.items.map(item => ({
  id: item.uid,
  label: item.name,
  mimeType: item.mimeType,
  thumbnailUrl: item.thumbnailUrl,
  thumbnailPending: item.thumbnailPending,
  size: item.size,
  createdAt: item.createdAt,
  metadata: {
    ...(item.extension ? {Format: item.extension.toUpperCase()} : {}),
    ...(item.sizeFormatted ? {Size: item.sizeFormatted} : {}),
    ...(item.dimensions ? {Dimensions: item.dimensions} : {}),
  },
})));

function createProject(settings: ProjectSettings): void {
  openImage.error = '';
  project.value = {...settings, name: 'Untitled project', extension: settings.format.toUpperCase(), layers: []};
}

function destroyImageEngine(): void {
  unsubscribeImage?.();
  unsubscribeImage = null;
  imageEngine?.destroy();
  imageEngine = null;
  imageState.value = null;
}

function layerSourceUrl(source: ImageLayerSource): string | undefined {
  if (typeof source === 'string') return source;
  if ('src' in source && typeof source.src === 'string') return source.src;
}

function handleCanvasError(message: string): void {
  destroyImageEngine();

  for (const url of imageUrls) URL.revokeObjectURL(url);

  imageUrls.clear();
  project.value = null;
  openImage.error = message;
}

watch([project, imageViewport], ([currentProject, viewport]) => {
  destroyImageEngine();

  if (!currentProject || !viewport || disposed) return;

  try {
    imageEngine = createImage({
      element: currentProject.layers[0]?.image ?? new window.Image(),
      config: {
        viewport,
        canvasWidth: currentProject.width,
        canvasHeight: currentProject.height,
        canvasBackgroundColor: currentProject.background === 'custom' ? currentProject.color : currentProject.background,
        wheelZoomEnabled: false,
        dragPanEnabled: false,
        pinchZoomEnabled: false,
        doubleClickZoomEnabled: false,
        keyboardShortcutsEnabled: false,
      },
    });

    for (const layer of currentProject.layers) {
      imageEngine.addLayer({source: layer.image, name: layer.name});
    }

    unsubscribeImage = imageEngine.subscribe(state => {
      imageState.value = state;
    });
    imageState.value = imageEngine.getState();
  } catch {
    handleCanvasError('This canvas could not be opened. Try a smaller image or canvas size.');
  }
}, {flush: 'post'});

watch(launcherTarget, element => {
  importDropzone?.destroy();
  importDropzone = null;

  if (!element) return;

  importDropzone = createDropzone({
    element: element,
    config: {
      accept: imageExtensions,
      multipleEnabled: true,
      openOnClickEnabled: false,
      imageThumbnailsEnabled: false,
      disabled: openImage.processing,
      onChange(state) {
        draggingOver.value = state.draggingOver;

        if (!state.files.length) return;

        importDropzone?.clearFiles();
        openImage.handleSubmit(state.files.map(entry => entry.file));
      },
      onError(error) {
        openImage.error = error.message;
      },
    },
  });
}, {flush: 'post'});

watch(() => openImage.processing, processing => {
  if (importDropzone) importDropzone.config.disabled = processing;
});

onBeforeUnmount(() => {
  disposed = true;
  imageRequest?.abort();
  pickerRequest?.abort();
  importDropzone?.destroy();
  destroyImageEngine();

  for (const url of imageUrls) URL.revokeObjectURL(url);

  imageUrls.clear();
});

const toolSections = [
  {
    id: 'navigate',
    label: 'Navigate',
    tools: [
      {label: 'Move', icon: Move},
      {label: 'Hand', icon: Hand},
    ],
  },
  {
    id: 'transform',
    label: 'Transform',
    tools: [
      {label: 'Crop', icon: Crop},
      {label: 'Resize', icon: Scaling},
      {label: 'Rotate', icon: RotateCw},
      {label: 'Flip', icon: FlipHorizontal},
      {label: 'Straighten', icon: Ruler},
      {label: 'Perspective', icon: Box},
    ],
  },
  {
    id: 'select',
    label: 'Select',
    tools: [
      {label: 'Marquee', icon: SquareDashed},
      {label: 'Lasso', icon: Lasso},
      {label: 'Magic', icon: WandSparkles},
      {label: 'Subject', icon: ScanFace},
    ],
  },
  {
    id: 'retouch',
    label: 'Retouch',
    tools: [
      {label: 'Liquify', icon: Spline},
      {label: 'Heal', icon: Bandage},
      {label: 'Clone', icon: Stamp},
      {label: 'Remove', icon: BrushCleaning},
      {label: 'Erase', icon: Eraser},
    ],
  },
  {
    id: 'paint',
    label: 'Paint',
    tools: [
      {label: 'Brush', icon: Paintbrush},
      {label: 'Pencil', icon: Pencil},
      {label: 'Fill', icon: PaintBucket},
      {label: 'Gradient', icon: Blend},
      {label: 'Picker', icon: Pipette},
    ],
  },
  {
    id: 'adjust',
    label: 'Adjust',
    tools: [
      {label: 'Adjustments', icon: SlidersHorizontal},
      {label: 'Filters / Effects', icon: ListFilter},
    ],
  },
  {
    id: 'ai',
    label: 'AI',
    tools: [
      {label: 'Enhance', icon: Sparkles},
      {label: 'Upscale', icon: Expand},
      {label: 'Remove BG', icon: ImageOff},
      {label: 'AI Edit', icon: Bot},
    ],
  },
];

const historyActions = [
  {label: 'Undo', icon: Undo2},
  {label: 'Redo', icon: Redo2},
];
</script>

<template>
  <Head title="Studio"/>

  <Page>
    <div class="absolute inset-0 overflow-x-auto">

      <!-- Project Launcher -->
      <div
        v-if="!project" ref="launcherTarget" class="h-full overflow-y-auto p-6 sm:p-10"
        :class="{'bg-primary/5 ring-2 ring-inset ring-primary/40': draggingOver}"
        @dragenter.stop @dragover.stop @dragleave.stop @drop.stop
      >
        <div class="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center py-10 text-center">
          <div class="mb-6 grid size-14 place-items-center rounded-2xl border border-primary/20 bg-primary/10 text-primary shadow-raised">
            <WandSparkles class="size-6" aria-hidden="true"/>
          </div>
          <Caption class="mb-4">Esbelle Studio</Caption>
          <h1 class="text-2xl font-semibold tracking-tight sm:text-3xl">What do you want to work on?</h1>
          <p class="mt-3 max-w-md text-sm text-foreground-muted">Start with a blank canvas or an image of your own.</p>

          <!-- Launcher Actions -->
          <div class="mt-8 flex flex-wrap justify-center gap-3">

            <!-- New Project -->
            <Button size="lg" :disabled="openImage.processing" @click="newProjectDialog?.show()">
              <Plus aria-hidden="true"/>
              New Project
            </Button>

            <!-- Open Image -->
            <Button variant="outline" size="lg" :loading="openImage.processing" @click="openImage.handleSubmit()">
              <ImagePlus aria-hidden="true"/>
              Open Image
            </Button>
          </div>
          <p class="mt-4 text-xs text-foreground-subtle" role="status">{{ draggingOver ? 'Drop your images to choose them' : 'Or drop images here' }}</p>
          <FieldError v-if="openImage.error" class="mt-4 max-w-md" :errors="[openImage.error]"/>

          <!-- Open Project -->
          <Button variant="ghost" class="mt-5" disabled aria-describedby="open-project-note">
            <FolderOpen aria-hidden="true"/>
            Open Project
          </Button>
          <p id="open-project-note" class="mt-1 text-xs text-foreground-subtle">Project files are coming later.</p>

          <!-- Presets -->
          <div class="mt-12 w-full">
            <div class="mb-5 flex items-center gap-4">

              <!-- Separator -->
              <Separator class="flex-1"/>
              <Caption as="h2">Presets</Caption>

              <!-- Separator -->
              <Separator class="flex-1"/>
            </div>
            <div class="grid grid-cols-2 gap-3 sm:grid-cols-5">

              <!-- Preset -->
              <Button
                v-for="preset in projectPresets" :key="preset.label" variant="outline"
                class="h-auto! flex-col gap-3 bg-surface/50 px-3 py-5 font-medium"
                :disabled="openImage.processing" @click="newProjectDialog?.show(preset)"
              >
                <component :is="preset.icon" class="size-5 text-foreground-muted" aria-hidden="true"/>
                <span>{{ preset.label }}</span>
                <span class="text-[11px] text-foreground-subtle tabular-nums">{{ preset.width }} × {{ preset.height }}</span>
              </Button>

              <!-- Custom -->
              <Button variant="outline" class="h-auto! flex-col gap-3 bg-surface/50 px-3 py-5 font-medium" :disabled="openImage.processing" @click="newProjectDialog?.show()">
                <Settings2 class="size-5 text-foreground-muted" aria-hidden="true"/>
                <span>Custom</span>
                <span class="text-[11px] text-foreground-subtle">Your dimensions</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <!-- Active Project -->
      <div v-else class="flex h-full min-w-[44rem] flex-col overflow-hidden bg-background">

        <!-- Topbar -->
        <header class="flex h-topbar-height shrink-0 items-center gap-4 border-b border-topbar-border bg-topbar px-4 text-topbar-foreground">

          <!-- Project -->
          <div class="flex min-w-0 flex-1 items-center gap-3">
            <div class="grid size-9 shrink-0 place-items-center rounded-lg border border-topbar-border bg-topbar-accent/10 text-topbar-accent">
              <FileImage class="size-4" aria-hidden="true"/>
            </div>
            <div class="min-w-0">
              <h1 class="truncate text-sm font-semibold">{{ project.name }}</h1>
              <p class="mt-0.5 truncate text-xs text-topbar-foreground/50">{{ imageState?.canvasWidth }} × {{ imageState?.canvasHeight }} px · {{ project.extension }}</p>
            </div>
          </div>

          <!-- History Actions -->
          <div class="flex shrink-0 items-center gap-1">
            <Tooltip v-for="action in historyActions" :key="action.label">
              <TooltipTrigger as-child>

                <!-- History Action -->
                <Button type="button" variant="ghost" size="icon" class="text-topbar-foreground/65 hover:bg-topbar-accent/10 hover:text-topbar-foreground" :aria-label="action.label">
                  <component :is="action.icon" aria-hidden="true"/>
                </Button>
              </TooltipTrigger>
              <TooltipContent>{{ action.label }}</TooltipContent>
            </Tooltip>
          </div>

          <!-- Separator -->
          <Separator orientation="vertical" class="h-5 bg-topbar-border"/>

          <!-- Comparison Mode -->
          <div class="flex shrink-0 items-center gap-2">
            <Checkbox
              id="studio-comparison"
              class="border-topbar-border focus-visible:ring-topbar-ring data-[state=checked]:border-topbar-primary data-[state=checked]:bg-topbar-primary data-[state=checked]:text-topbar-primary-foreground"
            />
            <Label for="studio-comparison" class="cursor-pointer text-xs font-medium text-topbar-foreground/75">Comparison mode</Label>
          </div>

          <!-- Project Actions -->
          <div class="flex shrink-0 items-center gap-2">

            <!-- Save -->
            <Button type="button" variant="outline" class="border-topbar-border bg-transparent text-topbar-foreground hover:bg-topbar-accent/10">
              <Save aria-hidden="true"/>
              Save
            </Button>

            <!-- Export -->
            <Button type="button" class="border-topbar-primary bg-topbar-primary text-topbar-primary-foreground">
              <Download aria-hidden="true"/>
              Export
            </Button>

            <!-- More Options Dropdown -->
            <DropdownMenu>
              <DropdownMenuTrigger as-child>
                <Button type="button" variant="ghost" size="icon" class="text-topbar-foreground/65 hover:bg-topbar-accent/10 hover:text-topbar-foreground" aria-label="More options">
                  <Ellipsis aria-hidden="true"/>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" class="w-44">

                <!-- Placeholder -->
                <DropdownMenuItem>
                  <SquareDashed aria-hidden="true"/>
                  Placeholder
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <!-- Editor Workspace -->
        <div class="flex min-h-0 flex-1">

          <!-- Tools Sidebar -->
          <Sidebar collapsible="none" class="w-28 shrink-0 border-r border-sidebar-border" aria-label="Editing tools">
            <ScrollArea class="min-h-0 flex-1">
              <div class="space-y-4 px-4 py-4">
                <section v-for="section in toolSections" :key="section.id" :aria-labelledby="`studio-tools-${section.id}`" class="space-y-2">
                  <Caption :id="`studio-tools-${section.id}`" as="h2" variant="subtle">
                    {{ section.label }}
                  </Caption>
                  <div class="grid grid-cols-2 justify-items-center gap-2">
                    <Tooltip v-for="tool in section.tools" :key="tool.label">
                      <TooltipTrigger as-child>

                        <!-- Tool -->
                        <Button type="button" variant="ghost" size="icon" :aria-label="tool.label">
                          <component :is="tool.icon" aria-hidden="true"/>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="right" :side-offset="12">{{ tool.label }}</TooltipContent>
                    </Tooltip>
                  </div>
                </section>
              </div>
            </ScrollArea>
          </Sidebar>

          <!-- Image Viewport -->
          <section ref="imageViewport" class="studio-viewport relative flex min-w-0 flex-1 items-center justify-center overflow-hidden p-6 xl:p-12" aria-label="Image viewport">
            <Canvas v-if="imageState" :state="imageState" :name="project.name" @scale="canvasScale = $event" @error="handleCanvasError"/>
          </section>

          <!-- History And Layers Sidebar -->
          <Sidebar side="right" collapsible="none" class="w-60 shrink-0 border-l border-sidebar-border xl:w-72" aria-label="History and layers">
            <ResizablePanelGroup direction="vertical">

              <!-- History -->
              <ResizablePanel :default-size="67" :min-size="20">
                <section class="flex h-full min-h-0 flex-col" aria-labelledby="studio-history">
                  <header class="flex h-12 shrink-0 items-center justify-between border-b border-sidebar-border px-4">
                    <Caption id="studio-history" as="h2" variant="inherit" class="gap-2 text-sidebar-foreground/80">
                      <History aria-hidden="true"/>
                      History
                    </Caption>
                    <span class="rounded border border-sidebar-border px-1.5 py-0.5 text-[10px] text-sidebar-foreground/45 tabular-nums">1</span>
                  </header>
                  <ScrollArea class="min-h-0 flex-1">
                    <div class="m-2 flex items-center gap-3 rounded-md border border-sidebar-border bg-sidebar-accent/5 px-3 py-3 text-xs text-sidebar-foreground/80">
                      <component :is="imageState?.layers.length ? Image : Plus" class="size-4 shrink-0" aria-hidden="true"/>
                      {{ imageState?.layers.length ? 'Image opened' : 'Project created' }}
                    </div>
                  </ScrollArea>
                </section>
              </ResizablePanel>

              <!-- Panel Resize Handle -->
              <ResizableHandle with-handle class="bg-sidebar-border [&>div]:border-sidebar-border [&>div]:bg-sidebar [&>div]:text-sidebar-foreground/50" aria-label="Resize history and layers"/>

              <!-- Layers -->
              <ResizablePanel :default-size="33" :min-size="20">
                <section class="flex h-full min-h-0 flex-col" aria-labelledby="studio-layers">
                  <header class="flex h-12 shrink-0 items-center justify-between border-b border-sidebar-border px-4">
                    <Caption id="studio-layers" as="h2" variant="inherit" class="gap-2 text-sidebar-foreground/80">
                      <Layers aria-hidden="true"/>
                      Layers
                    </Caption>
                    <span class="rounded border border-sidebar-border px-1.5 py-0.5 text-[10px] text-sidebar-foreground/45 tabular-nums">{{ imageState?.layers.length ?? 0 }}</span>
                  </header>
                  <ScrollArea class="min-h-0 flex-1">
                    <div v-if="imageState?.layers.length" class="space-y-2 p-2">
                      <div v-for="layer in imageState.layers" :key="layer.id" class="flex items-center gap-3 rounded-md border border-sidebar-primary/20 bg-sidebar-primary/10 p-2">
                        <img :src="layerSourceUrl(layer.source)" alt="" class="size-10 shrink-0 rounded border border-sidebar-border bg-background object-contain">
                        <span class="min-w-0 truncate text-xs">{{ layer.name }}</span>
                      </div>
                    </div>

                    <!-- No layers yet -->
                    <Empty v-else class="px-5 py-10 md:p-6 md:py-10">
                      <EmptyHeader>
                        <EmptyMedia class="mb-1 text-sidebar-foreground/25">
                          <Layers class="size-7" aria-hidden="true"/>
                        </EmptyMedia>
                        <EmptyTitle class="text-xs text-sidebar-foreground/70">No layers yet</EmptyTitle>
                        <EmptyDescription class="text-xs text-sidebar-foreground/45">Your image layers will appear here.</EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  </ScrollArea>
                </section>
              </ResizablePanel>
            </ResizablePanelGroup>
          </Sidebar>
        </div>

        <!-- Bottom Bar -->
        <footer class="flex h-topbar-height-sm shrink-0 items-center justify-between gap-4 border-t border-topbar-border bg-topbar px-4 text-topbar-foreground">

          <!-- Viewport Controls -->
          <div class="flex shrink-0 items-center gap-1">

            <!-- Fit -->
            <Button type="button" variant="ghost" size="sm" class="text-topbar-foreground/70 hover:bg-topbar-accent/10 hover:text-topbar-foreground" aria-label="Fit image to viewport">
              <Maximize aria-hidden="true"/>
              Fit
            </Button>

            <!-- Separator -->
            <Separator orientation="vertical" class="mx-2 h-4 bg-topbar-border"/>

            <!-- Zoom Out -->
            <Tooltip>
              <TooltipTrigger as-child>

                <!-- Zoom Out -->
                <Button type="button" variant="ghost" size="icon" class="text-topbar-foreground/65 hover:bg-topbar-accent/10 hover:text-topbar-foreground" aria-label="Zoom out">
                  <ZoomOut aria-hidden="true"/>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Zoom out</TooltipContent>
            </Tooltip>
            <span class="w-12 text-center text-xs tabular-nums" aria-label="Zoom level">{{ canvasScale }}%</span>

            <!-- Zoom In -->
            <Tooltip>
              <TooltipTrigger as-child>

                <!-- Zoom In -->
                <Button type="button" variant="ghost" size="icon" class="text-topbar-foreground/65 hover:bg-topbar-accent/10 hover:text-topbar-foreground" aria-label="Zoom in">
                  <ZoomIn aria-hidden="true"/>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Zoom in</TooltipContent>
            </Tooltip>

            <!-- Actual Size -->
            <Tooltip>
              <TooltipTrigger as-child>

                <!-- 100% -->
                <Button type="button" variant="ghost" size="sm" class="text-topbar-foreground/70 hover:bg-topbar-accent/10 hover:text-topbar-foreground" aria-label="Actual size (100%)">
                  100%
                </Button>
              </TooltipTrigger>
              <TooltipContent>Actual size</TooltipContent>
            </Tooltip>
          </div>

          <!-- Document Details -->
          <dl class="flex items-center gap-5 text-xs">
            <div class="flex items-center gap-2">
              <dt class="text-topbar-foreground/40">Dimensions</dt>
              <dd class="whitespace-nowrap text-topbar-foreground/70 tabular-nums">{{ imageState?.canvasWidth }} × {{ imageState?.canvasHeight }} px</dd>
            </div>
            <div class="flex items-center gap-2">
              <dt class="text-topbar-foreground/40">Type</dt>
              <dd class="text-topbar-foreground/70">{{ project.extension }}</dd>
            </div>
            <div class="flex items-center gap-2">
              <dt class="sr-only">Color space</dt>
              <dd class="rounded border border-topbar-border px-2 py-1 text-[10px] font-medium text-topbar-foreground/70">sRGB</dd>
            </div>
          </dl>
        </footer>
      </div>
    </div>
  </Page>

  <NewProjectDialog ref="newProjectDialog" @create="createProject"/>
  <FilePickerDialog
    v-model:open="openImage.isOpen"
    title="Open Image" description="Choose images from your computer or your library."
    :nodes="pickerNodes" :items="pickerItems" :accepted-media-types="['image/*']"
    :accept="imageExtensions" :initial-files="initialFiles" :loading="openImage.loading" :load-error="openImage.loadError"
    :processing="openImage.processing" :error="openImage.error"
    @update:open="value => { if (!value) openImage.hide(); }"
    @node-change="openImage.load($event)" @retry="openImage.load($event)" @select="(selection, files) => openImage.submit(selection, files)"
  />
</template>

<style scoped>
.studio-viewport {
  background-image: radial-gradient(var(--border) 1px, transparent 1px);
  background-size: 20px 20px;
}
</style>
