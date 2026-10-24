<script setup lang="ts">
import {
  ArrowDownAZ,
  ArrowDownWideNarrow,
  ArrowRight,
  X,
  CalendarArrowDown,
  CalendarArrowUp,
  Check,
  ChevronDown,
  Clock,
  CloudUpload,
  File as FileIcon,
  FileImage,
  FolderOpen,
  Info,
  Music,
  Search,
  Video,
  Library,
  ListSortDescending
} from '@lucide/vue';
import {computed, ref, watch} from 'vue';
import type {Component} from 'vue';
import {Badge} from 'workspace-packages/ui/badge';
import {Button} from 'workspace-packages/ui/button';
import {Dialog, DialogContent, DialogFooter} from 'workspace-packages/ui/dialog';
import {DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger} from 'workspace-packages/ui/dropdown-menu';
import {Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from 'workspace-packages/ui/empty';
import {FieldError} from 'workspace-packages/ui/field';
import {FileMetadata} from 'workspace-packages/ui/file-metadata';
import {Grid, GridItem, GridItemContent, GridItemLabel} from 'workspace-packages/ui/grid';
import {InputGroup, InputGroupAddon, InputGroupInput} from 'workspace-packages/ui/input-group';
import {ScrollArea} from 'workspace-packages/ui/scroll-area';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator
} from 'workspace-packages/ui/sidebar';
import {Spinner} from 'workspace-packages/ui/spinner';
import {Tree} from 'workspace-packages/ui/tree';

export type FilePickerNode = {
  id: string;
  label: string;
  icon?: Component;
  count?: number;
  defaultOpen?: boolean;
  children?: FilePickerNode[];
};

export type FilePickerItem = {
  id: string;
  label: string;
  mimeType: string;
  thumbnailUrl?: string | null;
  thumbnailPending?: boolean;
  metadata?: Record<string, string | number>;
  size?: number;
  createdAt?: string;
};

const props = withDefaults(defineProps<{
  nodes?: FilePickerNode[];
  items?: FilePickerItem[];
  title?: string;
  description?: string;
  acceptedMediaTypes?: string[];
  accept?: string[];
  initialFiles?: File[];
  multiple?: boolean;
  loading?: boolean;
  processing?: boolean;
  loadError?: string;
  error?: string;
}>(), {
  nodes: () => [],
  items: () => [],
  title: 'Select Files',
  description: 'Choose files to continue.',
  acceptedMediaTypes: () => [],
  initialFiles: () => [],
  multiple: true,
  loading: false,
  processing: false,
  loadError: '',
  error: '',
});

const open = defineModel<boolean>('open', {default: false});
const emit = defineEmits<{
  nodeChange: [id: string];
  select: [selection: string[], files: File[]];
  retry: [id: string];
}>();
const activeNodeId = ref<string | null>(null);
const selection = ref<string[]>([]);
const hoveredItemId = ref<string | null>(null);
const focusedItemId = ref<string | null>(null);
const search = ref('');
const sort = ref('recent');
const fileInput = ref<HTMLInputElement | null>(null);
const canSubmit = computed(() => selection.value.length > 0 && !props.processing && !props.loading);
const sortOptions = [
  {value: 'recent', label: 'Recent', icon: Clock},
  {value: 'name', label: 'Name', icon: ArrowDownAZ},
  {value: 'newest', label: 'Newest', icon: CalendarArrowDown},
  {value: 'oldest', label: 'Oldest', icon: CalendarArrowUp},
  {value: 'size', label: 'Size', icon: ArrowDownWideNarrow},
];
const selectedSort = computed(() => sortOptions.find(option => option.value === sort.value) ?? sortOptions[0]);

function matchesSearch(label: string, query: string): boolean {
  let position = 0;
  const text = label.toLocaleLowerCase();

  for (const character of query.toLocaleLowerCase().replace(/\s/g, '')) {
    position = text.indexOf(character, position);

    if (position === -1) return false;

    position++;
  }

  return true;
}

const visibleItems = computed(() => {
  const items = props.items.filter(item => (
    !props.acceptedMediaTypes.length || props.acceptedMediaTypes.some(type => (
      type.endsWith('/*') ? item.mimeType.startsWith(type.slice(0, -1)) : item.mimeType === type
    ))
  ) && matchesSearch(item.label, search.value));

  switch (sort.value) {
    case 'name':
      return items.sort((a, b) => a.label.localeCompare(b.label, undefined, {numeric: true}));
    case 'newest':
      return items.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
    case 'oldest':
      return items.sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));
    case 'size':
      return items.sort((a, b) => (b.size ?? 0) - (a.size ?? 0));
    default:
      return items;
  }
});

const filePreview = computed(() => (
  visibleItems.value.find(item => item.id === hoveredItemId.value)
  ?? visibleItems.value.find(item => item.id === focusedItemId.value)
  ?? props.items.find(item => item.id === selection.value.at(-1))
));

function selectItem(id: string): void {
  if (props.loading || props.processing) return;

  selection.value = selection.value.includes(id)
    ? selection.value.filter(selected => selected !== id)
    : props.multiple ? [...selection.value, id] : [id];
}

function resetView(): void {
  selection.value = [];
  hoveredItemId.value = null;
  focusedItemId.value = null;
  search.value = '';
  sort.value = 'recent';
}

function changeNode(id: string | null): void {
  if (props.processing || id === activeNodeId.value) return;

  resetView();
  activeNodeId.value = id;

  if (id !== null) emit('nodeChange', id);
}

function hasNode(nodes: FilePickerNode[], id: string): boolean {
  return nodes.some(node => node.id === id || (node.children && hasNode(node.children, id)));
}

function itemIcon(mimeType: string) {
  if (mimeType.startsWith('image/')) return FileImage;
  if (mimeType.startsWith('video/')) return Video;
  if (mimeType.startsWith('audio/')) return Music;

  return FileIcon;
}

function hide(): void {
  if (props.processing) return;

  open.value = false;
}

function submit(): void {
  if (!canSubmit.value) return;

  emit('select', [...selection.value], []);
}

function openFilePicker(): void {
  if (props.processing) return;

  fileInput.value?.click();
}

function submitLocalFiles(files: File[]): void {
  if (!open.value || props.processing || !files.length) return;

  emit('select', [], props.multiple ? [...files] : files.slice(0, 1));
}

function selectLocalFiles(event: Event): void {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  submitLocalFiles(files);
}

watch(visibleItems, items => {
  if (!items.some(item => item.id === hoveredItemId.value)) hoveredItemId.value = null;
  if (!items.some(item => item.id === focusedItemId.value)) focusedItemId.value = null;
});

watch(() => props.nodes, nodes => {
  if (!open.value || (activeNodeId.value !== null && hasNode(nodes, activeNodeId.value))) return;

  changeNode(nodes[0]?.id ?? null);
}, {deep: true});

watch(open, isOpen => {
  activeNodeId.value = null;
  resetView();

  if (!isOpen) return;

  if (props.initialFiles.length) {
    submitLocalFiles(props.initialFiles);

    return;
  }

  changeNode(props.nodes[0]?.id ?? null);
}, {immediate: true});
</script>

<template>

  <!-- File Picker Dialog -->
  <Dialog :open="open" :dismissible="!processing" @update:open="value => { if (!value) hide(); }">
    <DialogContent class="flex flex-col gap-0 overflow-hidden p-0 sm:max-w-6xl aspect-3/2" :show-close-button="false">

      <div v-if="open" class="flex min-h-0 flex-1 overflow-hidden" :inert="processing">

        <!-- Library -->
        <Sidebar size="sm" collapsible="none" class="shrink-0 border-r border-sidebar-border" aria-label="Library">
          <SidebarHeader class="px-4 border-b text-foreground-muted">
            <h2 class="flex items-center gap-2 text-sm font-medium">
              <Library class="size-4" aria-hidden="true"/>
              Library
            </h2>
          </SidebarHeader>

          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>

                <!-- Library Folders -->
                <Tree
                  :data="nodes"
                  :selected-id="activeNodeId ?? undefined"
                  class="w-full min-w-0"
                  aria-label="Library folders"
                  @activate="changeNode($event.id)"
                />
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <!-- Separator -->
          <SidebarSeparator/>

          <!-- Sidebar Footer -->
          <SidebarFooter class="shrink-0">
            <SidebarMenu>

              <!-- Close -->
              <SidebarMenuItem>
                <SidebarMenuButton type="button" :disabled="processing" @click="openFilePicker()" class="text-sidebar-foreground">
                  <X aria-hidden="true"/>
                  <span>Close</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>

            <input
              ref="fileInput" type="file" hidden :accept="accept?.join(',') || acceptedMediaTypes.join(',')"
              :multiple="multiple" :disabled="processing" @change="selectLocalFiles"
            >
          </SidebarFooter>
        </Sidebar>

        <!-- Active node -->
        <div class="flex min-h-0 min-w-0 flex-1 flex-col">
          <div class="flex shrink-0 items-center gap-4 py-4 px-4">

            <!-- Search this node -->
            <InputGroup class="min-w-0 flex-1">
              <InputGroupAddon>
                <Search aria-hidden="true"/>
              </InputGroupAddon>
              <InputGroupInput v-model="search" type="search" placeholder="Search assets…" aria-label="Search assets" :disabled="loading"/>
            </InputGroup>

            <!-- Sort By -->
            <DropdownMenu>
              <DropdownMenuTrigger as-child>
                <Button type="button" variant="outline" size="icon" :disabled="loading" :aria-label="`Sort by: ${selectedSort.label}`">
                  <ListSortDescending aria-hidden="true"/>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" class="w-44">
                <DropdownMenuRadioGroup v-model="sort" aria-label="Sort assets">
                  <DropdownMenuRadioItem v-for="option in sortOptions" :key="option.value" :value="option.value">
                    <component :is="option.icon" aria-hidden="true"/>
                    {{ option.label }}
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <!-- Upload Asset -->
            <Button variant="outline" size="icon" :disabled="processing" @click="openFilePicker()">
              <CloudUpload aria-hidden="true"/>
            </Button>
          </div>

          <!-- Loading State -->
          <div v-if="loading" class="flex min-h-0 flex-1 items-center justify-center gap-2" role="status">
            <Spinner class="size-4"/>
            Loading files…
          </div>

          <!-- Grid of Files -->
          <ScrollArea v-else-if="visibleItems.length" class="min-h-0 flex-1 px-4 pb-4">
            <Grid item-size="sm" gap="sm" aria-label="Assets">
              <GridItem
                v-for="item in visibleItems" :key="item.id" interactive
                :aria-label="item.label" :aria-pressed="selection.includes(item.id)"
                @click="selectItem(item.id)"
                @mouseenter="hoveredItemId = item.id" @mouseleave="hoveredItemId = null"
                @focus="focusedItemId = item.id; hoveredItemId = null" @blur="focusedItemId = null"
              >

                <!-- File Thumbnail -->
                <GridItemContent>
                  <img v-if="item.thumbnailUrl" :src="item.thumbnailUrl" alt="" loading="lazy" class="size-full object-cover">

                  <!-- File Type -->
                  <Badge variant="secondary" size="icon" class="absolute top-2 left-2 opacity-80">
                    <component :is="itemIcon(item.mimeType)" aria-hidden="true"/>
                  </Badge>
                </GridItemContent>

                <!-- File Label -->
                <GridItemLabel :name="item.label"/>
              </GridItem>
            </Grid>
          </ScrollArea>

          <!-- No assets here yet -->
          <Empty v-else class="min-h-0 flex-1">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FolderOpen aria-hidden="true"/>
              </EmptyMedia>
              <EmptyTitle>{{ search ? 'No assets found' : 'No assets here yet' }}</EmptyTitle>
              <EmptyDescription>
                {{ search ? 'Try a different search term.' : 'Choose another folder or upload an asset from your computer.' }}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent v-if="!search && !items.length">

              <!-- Upload Asset -->
              <Button type="button" variant="primary" :disabled="processing" @click="openFilePicker()">
                <CloudUpload aria-hidden="true"/>
                Upload Asset
              </Button>
            </EmptyContent>
          </Empty>

        </div>

        <!-- Preview Sidebar -->
        <Sidebar side="right" size="sm" collapsible="none" class="shrink-0 border-l border-sidebar-border" aria-label="File preview">

          <!-- Preview Header -->
          <SidebarHeader class="px-4 border-b text-foreground-muted">
            <h2 class="flex items-center gap-2 text-sm font-medium">
              <Info class="size-4" aria-hidden="true"/>
              Preview
            </h2>
          </SidebarHeader>

          <!-- Preview Content -->
          <SidebarContent class="gap-4 p-4">
            <template v-if="filePreview">
              <div class="aspect-9/16 w-full shrink-0 overflow-hidden rounded-md bg-surface-muted">

                <!-- Preview Image -->
                <img v-if="filePreview.thumbnailUrl" :src="filePreview.thumbnailUrl" :alt="filePreview.label" class="size-full object-cover">

                <!-- Preview Image Fallback-->
                <div v-else class="flex size-full items-center justify-center text-foreground-muted">
                  <component :is="itemIcon(filePreview.mimeType)" class="size-10" aria-hidden="true"/>
                  <span class="sr-only">No preview available</span>
                </div>
              </div>

              <!-- Preview Filename-->
              <p class="line-clamp-2 h-10 shrink-0 break-words text-sm leading-5 font-medium" :title="filePreview.label">{{ filePreview.label }}</p>

              <!-- Preview Metadata -->
              <FileMetadata v-if="filePreview.metadata && Object.keys(filePreview.metadata).length" :metadata="filePreview.metadata"/>
            </template>

            <Empty v-else class="p-0 md:p-0">
              <EmptyHeader>
                <EmptyDescription class="text-sm">Select an asset to preview.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </SidebarContent>

          <!-- Separator -->
          <SidebarSeparator/>

          <!-- Sidebar Footer -->
          <SidebarFooter class="shrink-0">
            <SidebarMenu>

              <!-- Open -->
              <SidebarMenuItem>
                <SidebarMenuButton variant="accent" type="button" :disabled="!canSubmit" @click="submit()">
                  <ArrowRight aria-hidden="true"/>
                  <span>Open</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>
      </div>
    </DialogContent>
  </Dialog>
</template>
