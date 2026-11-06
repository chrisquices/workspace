<script setup lang="ts">
import { Check, ChevronDown, ChevronsUpDown, Info, Maximize2 } from '@lucide/vue';
import { computed, ref } from 'vue';
import { Button } from 'workspace-packages/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from 'workspace-packages/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from 'workspace-packages/ui/collapsible';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from 'workspace-packages/ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from 'workspace-packages/ui/sheet';
import { Spinner } from 'workspace-packages/ui/spinner';
import UploadQueue from '@/components/Upload/UploadQueue.vue';
import type { UploadFile } from '@/components/Upload/types';

// region --- Upload Panel -----------------------------------------------------------------------------------------------------------------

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
const filterCounts = computed(function () {
  const counts = { all: props.files.length, queued: 0, uploading: 0, failed: 0, completed: 0 };

  for (const file of props.files) counts[file.state]++;

  return counts;
});
const filterLabel = computed(function () {
 return filters.find(function (option) {
 return option.value === filter.value;
})?.label ?? 'All';
});
const filteredFiles = computed(function () {
 return filter.value === 'all' ? props.files : props.files.filter(function (file) {
 return file.state === filter.value;
});
});
const totalCount = computed(function () {
 return props.files.length;
});
const completedCount = computed(function () {
 return props.files.filter(function (file) {
 return file.state === 'completed';
}).length;
});
const uploadingFiles = computed(function () {
 return props.files.filter(function (file) {
 return file.state === 'uploading';
});
});
const summary = computed(function () {
 return `${uploadingFiles.value.length ? 'Uploading' : 'Uploaded'} ${completedCount.value}/${totalCount.value}`;
});
const hasPendingUploads = computed(function () {
 return filterCounts.value.queued + filterCounts.value.uploading > 0;
});
const hasFailedUploads = computed(function () {
 return !hasPendingUploads.value && filterCounts.value.failed > 0;
});
const statusText = computed(function () {
  if (hasPendingUploads.value) {
    return props.remainingTime || 'Uploading your files…';
  }

  if (hasFailedUploads.value) {
    const count = filterCounts.value.failed;

    return `${count} file${count === 1 ? '' : 's'} failed to upload`;
  }

  return totalCount.value ? 'All files uploaded successfully' : 'No uploads to show';
});
function expandPanel(): void {
 sheetOpen.value = true;
}

// endregion
</script>

<template>

  <!-- Uploads -->
  <Card data-slot="upload-panel" role="region" class="fixed inset-x-4 bottom-4 z-overlay gap-0 overflow-hidden bg-popover solid-surface noise-texture py-0 shadow-xl rounded-b-sm rounded-t-3xl sm:left-auto sm:w-96">
    <CardHeader class="sr-only"><CardTitle>Uploads</CardTitle></CardHeader>

    <CardContent class="p-0">

      <!-- Upload queue visibility -->
      <Collapsible v-model:open="expanded" class="flex flex-col">
        <CollapsibleTrigger as-child>

          <!-- Upload status -->
          <Button type="button" variant="secondary" size="lg" class="order-2 border-0 rounded-none bg-popover! solid-surface noise-texture">

            <!-- Loading -->
            <Spinner v-if="hasPendingUploads" class="size-4 shrink-0 text-primary motion-reduce:animate-none" />
            <Info v-else-if="hasFailedUploads" class="size-4 shrink-0 text-primary" />
            <Check v-else class="size-4 shrink-0 text-primary" />
            <span class="min-w-0 flex-1 text-left flex gap-3 items-center">
              <span class="block truncate text-sm font-medium">{{ summary }}</span>
              <span :class="[
                  'block truncate text-xs font-normal',
                  hasFailedUploads ? 'text-destructive' : 'text-foreground-muted',
              ]">
                {{ statusText }}
              </span>
            </span>
          </Button>
        </CollapsibleTrigger>

        <CollapsibleContent class="motion-reduce:animate-none">
          <div class="flex h-[min(60dvh,32rem)] flex-col">
            <div class="flex shrink-0 items-center justify-between gap-3 border-b border-border-faint h-auto min-h-14 px-4">

              <span class="text-sm font-semibold">Uploads</span>
              <div class="flex items-center gap-1">

                <!-- Filter By Status Dropdown -->
                <DropdownMenu>
                  <DropdownMenuTrigger as-child>

                    <!-- Filter uploads -->
                    <Button type="button" size="default" variant="ghost">
                      {{ filterLabel }}
                      <ChevronsUpDown />
                    </Button>
                  </DropdownMenuTrigger>

                  <DropdownMenuContent align="end">

                    <!-- Filter by upload status -->
                    <DropdownMenuRadioGroup v-model="filter">
                      <DropdownMenuRadioItem v-for="option in filters" :key="option.value" :value="option.value">
                        {{ option.label }} ({{ filterCounts[option.value] }})
                      </DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>

                  <!-- Expand Upload Panel -->
                  <Button type="button" variant="ghost" size="icon" @click="expandPanel">
                    <Maximize2 />
                  </Button>
              </div>
            </div>
            <UploadQueue :files="filteredFiles" @cancel="emit('cancel', $event)" @retry="emit('retry', $event)" />
          </div>
        </CollapsibleContent>

      </Collapsible>
    </CardContent>
  </Card>

  <!-- Uploads -->
  <Sheet v-model:open="sheetOpen">

    <!-- Uploads Sheet -->
    <SheetContent class="w-full bg-popover sm:max-w-xl">
      <SheetHeader class="shrink-0 gap-2 pr-12">
        <SheetTitle>Uploads</SheetTitle>
        <SheetDescription>{{ completedCount }} / {{ totalCount }} Completed <span :class="[{ 'text-destructive': hasFailedUploads }]">· {{ statusText }}</span></SheetDescription>
      </SheetHeader>

      <div class="flex justify-end px-4">

          <!-- Upload filter Dropdown -->
          <DropdownMenu>
            <DropdownMenuTrigger as-child>

              <!-- Filter uploads -->
              <Button type="button" size="default" variant="ghost">
                {{ filterLabel }}
                <ChevronDown />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end">

              <!-- Filter by upload status -->
              <DropdownMenuRadioGroup v-model="filter">
                <DropdownMenuRadioItem v-for="option in filters" :key="option.value" :value="option.value">
                  {{ option.label }} ({{ filterCounts[option.value] }})
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
      </div>
      <div class="flex min-h-0 flex-1 flex-col"><UploadQueue :files="filteredFiles" @cancel="emit('cancel', $event)" @retry="emit('retry', $event)" /></div>
    </SheetContent>
  </Sheet>
</template>
