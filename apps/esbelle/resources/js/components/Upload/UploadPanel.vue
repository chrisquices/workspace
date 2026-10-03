<script setup lang="ts">
import { Check, ChevronDown, ChevronsUpDown, Info, Maximize2 } from '@lucide/vue';
import { computed, ref } from 'vue';
import { Button } from '@workspace/ui/button';
import { Card, CardTitle } from '@workspace/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@workspace/ui/collapsible';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuTrigger,
} from '@workspace/ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@workspace/ui/sheet';
import { Spinner } from '@workspace/ui/spinner';
import UploadQueue from './UploadQueue.vue';
import type { UploadFile } from './types';

const props = defineProps<{
  files: readonly UploadFile[];
  remainingTime?: string;
}>();

const emit = defineEmits<{
  cancel: [id: string];
  retry: [id: string];
}>();

const expanded = ref(true);
const sheetOpen = ref(false);
const filter = ref('all');
const filters = [
  { value: 'all', label: 'All' },
  { value: 'queued', label: 'Queued' },
  { value: 'uploading', label: 'Uploading' },
  { value: 'failed', label: 'Failed' },
  { value: 'completed', label: 'Completed' },
] as const;
const filterCounts = computed(() => {
  const counts = { all: props.files.length, queued: 0, uploading: 0, failed: 0, completed: 0 };

  for (const file of props.files) counts[file.state]++;

  return counts;
});
const filterLabel = computed(() => filters.find(option => option.value === filter.value)?.label ?? 'All');
const filteredFiles = computed(() => filter.value === 'all' ? props.files : props.files.filter(file => file.state === filter.value));
const totalCount = computed(() => props.files.length);
const completedCount = computed(() => props.files.filter(file => file.state === 'completed').length);
const uploadingFiles = computed(() => props.files.filter(file => file.state === 'uploading'));
const summary = computed(() => `${uploadingFiles.value.length ? 'Uploading' : 'Uploaded'} ${completedCount.value}/${totalCount.value}`);
const hasPendingUploads = computed(() => filterCounts.value.queued + filterCounts.value.uploading > 0);
const hasFailedUploads = computed(() => !hasPendingUploads.value && filterCounts.value.failed > 0);
const statusText = computed(() => {
  if (hasPendingUploads.value) {
    return props.remainingTime || 'Uploading your files…';
  }

  if (hasFailedUploads.value) {
    const count = filterCounts.value.failed;

    return `${count} file${count === 1 ? '' : 's'} failed to upload`;
  }

  return totalCount.value ? 'All files uploaded successfully' : 'No uploads to show';
});
</script>

<template>
  <Sheet v-model:open="sheetOpen">
    <Collapsible v-model:open="expanded" as-child>

      <!-- Uploads -->
      <Card
        data-slot="upload-panel"
        role="region"
        aria-label="Uploads"
        class="fixed inset-x-4 bottom-4 z-overlay gap-0 overflow-hidden bg-popover py-0 shadow-xl sm:left-auto sm:w-96"
      >
        <CollapsibleContent class="motion-reduce:animate-none">
          <div class="flex h-[min(60dvh,32rem)] flex-col">
            <div class="flex shrink-0 items-center justify-between gap-3 border-b border-border-faint h-auto min-h-14 px-4">

              <CardTitle class="text-sm font-semibold">Uploads</CardTitle>
              <div class="flex items-center gap-1">

                <!-- Filter By Status Dropdown -->
                <DropdownMenu>
                  <DropdownMenuTrigger as-child>
                    <Button variant="ghost" :aria-label="`Filter uploads: ${filterLabel}`">
                      {{ filterLabel }}
                      <ChevronsUpDown aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuRadioGroup v-model="filter">
                      <DropdownMenuRadioItem v-for="option in filters" :key="option.value" :value="option.value">
                        {{ option.label }} ({{ filterCounts[option.value] }})
                      </DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>

                <SheetTrigger as-child>

                  <!-- Expand Upload Panel -->
                  <Button variant="ghost" size="icon" aria-label="Expand Upload Panel">
                    <Maximize2 aria-hidden="true" />
                  </Button>
                </SheetTrigger>
              </div>
            </div>
            <UploadQueue :files="filteredFiles" @cancel="emit('cancel', $event)" @retry="emit('retry', $event)" />
          </div>
        </CollapsibleContent>

        <CollapsibleTrigger as-child>

          <!-- Upload status -->
          <Button
            variant="secondary"
            size="lg"
            :aria-label="expanded ? 'Collapse uploads' : 'Expand uploads'"
            class="h-auto min-h-14 rounded-none"
          >
            <Spinner v-if="hasPendingUploads" class="size-4 shrink-0 text-primary motion-reduce:animate-none" aria-hidden="true" />
            <Info v-else-if="hasFailedUploads" class="size-4 shrink-0 text-primary" aria-hidden="true" />
            <Check v-else class="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span class="min-w-0 flex-1 text-left flex gap-3 items-center">
              <span class="block truncate text-sm font-medium">{{ summary }}</span>
              <span class="block truncate text-xs font-normal" :class="hasFailedUploads ? 'text-destructive' : 'text-foreground-muted'">
                {{ statusText }}
              </span>
            </span>
          </Button>
        </CollapsibleTrigger>
      </Card>
    </Collapsible>

    <!-- Uploads Sheet -->
    <SheetContent class="w-full bg-popover sm:max-w-xl">
      <SheetHeader class="shrink-0 gap-2 pr-12">
        <div class="flex items-center justify-between gap-3">
          <SheetTitle>Uploads</SheetTitle>

          <!-- Upload filter Dropdown -->
          <DropdownMenu>
            <DropdownMenuTrigger as-child>
              <Button variant="ghost" :aria-label="`Filter uploads: ${filterLabel}`">
                {{ filterLabel }}
                <ChevronDown aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuRadioGroup v-model="filter">
                <DropdownMenuRadioItem v-for="option in filters" :key="option.value" :value="option.value">
                  {{ option.label }} ({{ filterCounts[option.value] }})
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <SheetDescription>
          {{ completedCount }} / {{ totalCount }} Completed
          <span :class="{ 'text-destructive': hasFailedUploads }">· {{ statusText }}</span>
        </SheetDescription>
      </SheetHeader>
      <UploadQueue :files="filteredFiles" @cancel="emit('cancel', $event)" @retry="emit('retry', $event)" />
    </SheetContent>
  </Sheet>
</template>
