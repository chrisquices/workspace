<script setup lang="ts">
import {Files, X} from '@lucide/vue';
import {computed, ref, watch} from 'vue';
import {toastFirstValidationError, useInertiaHelperForm} from 'workspace-packages/inertia-helper';
import {Button} from 'workspace-packages/ui/button';
import {Editable, EditableArea, EditableInput, EditablePreview} from 'workspace-packages/ui/editable';
import {Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle} from 'workspace-packages/ui/empty';
import {FileMetadata} from 'workspace-packages/ui/file-metadata';
import {Sidebar, SidebarContent, SidebarHeader} from 'workspace-packages/ui/sidebar';
import {TruncateMiddle} from 'workspace-packages/ui/truncate-middle';
import FileController from '@/actions/App/Http/Controllers/FileController';
import {MediaPreview} from '@/components/Preview';
import {splitRenameFileName} from '@/lib/file-name';
import {useLocalPreference} from '@/lib/local-preferences';
import type {LibraryItem} from '@/types/library';

// region --- Library Details Sidebar ------------------------------------------------------------------------------------------------------

const props = defineProps<{
  item: LibraryItem | null;
  readOnly: boolean;
}>();

const open = useLocalPreference('library.details-sidebar-open', false, function (value): value is boolean {
  return typeof value === 'boolean';
});

function toggle(): void {
  open.value = !open.value;
}

function close(): void {
  open.value = false;
}

const metadata = computed(function (): Record<string, string | number> {
  const file = props.item;
  if (!file) return {};

  return {
    Type: file.type.charAt(0).toUpperCase() + file.type.slice(1),
    ...(file.type !== 'folder' ? {
      Format: file.extension.toUpperCase() || file.mimeType,
      Size: file.sizeFormatted,
    } : {}),
    ...(file.dimensions ? {Dimensions: file.dimensions} : {}),
    ...(file.durationFormatted ? {Duration: file.durationFormatted} : {}),
    Created: file.createdAtFormatted,
  };
});

const renameEditing = ref(false);
watch(function () {
  return props.item;
}, function () {
  renameEditing.value = false;
});

const renameName = computed(function () {
  return props.item ? splitRenameFileName(props.item) : {name: '', suffix: ''};
});

const renameFileForm = useInertiaHelperForm({
  config: {openable: false, minimumLoading: false},
  form: {
    uid: '',
    name: '',

    handleSubmit(name: string | null | undefined): void {
      if (this.processing) return;
      const file = props.item;

      if (props.readOnly || !file || `${name}${renameName.value.suffix}` === file.name) {
        return;
      }

      this.uid = file.uid;
      this.name = name ?? '';
      this.submit();
    },

    submit(): void {
      this.patch(FileController.update(this.uid).url, {
        invalidateCacheTags: ['library'],
        preserveScroll: true,
        preserveState: true,
        onError: toastFirstValidationError,
      });
    },
  },
});

defineExpose({toggle: toggle});

// endregion
</script>

<template>

  <!-- File details sidebar -->
  <Transition
    enter-active-class="transition-[width,opacity] duration-250 ease-out motion-reduce:transition-none"
    enter-from-class="w-0! opacity-0"
    enter-to-class="w-80 opacity-100"
    leave-active-class="transition-[width,opacity] duration-200 ease-in motion-reduce:transition-none"
    leave-from-class="w-80 opacity-100"
    leave-to-class="w-0! opacity-0">
    <div v-if="open" id="library-details-sidebar" class="flex min-h-0 w-80 max-w-full shrink-0 overflow-hidden">

      <!-- File details -->
      <Sidebar side="right" collapsible="none" size="default" class="relative h-auto min-h-0 w-80 max-w-full shrink-0 border-l border-border">
        <SidebarHeader class="flex-row items-center justify-end px-4">

          <!-- Close details -->
          <Button type="button" variant="ghost" size="icon-sm" @click="close">
            <X/>
          </Button>
        </SidebarHeader>

        <!-- Selected file information -->
        <SidebarContent class="gap-4 p-4">
          <template v-if="props.item">

            <!-- Media preview -->
            <MediaPreview
              :key="props.item.uid"
              :file="props.item"
              :source="props.item.type === 'folder' ? '' : FileController.show(props.item.uid).url"
              :player-id="`sidebar-${props.item.uid}`"
              :interactive="false"
              :autoplay="false"
            class="aspect-[2/3] h-auto shrink-0 overflow-hidden rounded-lg"/>

            <!-- File name -->
            <div class="flex min-w-0 items-center gap-2">

              <!-- Editable file name -->
              <Editable @update:state="renameEditing = $event === 'edit'" :key="props.item.uid + props.item.name" :default-value="renameName.name" activation-mode="focus" :readonly="props.readOnly" :disabled="renameFileForm.processing" class="min-w-0 flex-1" @submit="renameFileForm.handleSubmit">
                <EditableArea>
                  <EditablePreview class="px-0 text-sm font-semibold focus-visible:ring-0 focus-visible:border-transparent">

                    <!-- File name -->
                      <TruncateMiddle optimize>{{ props.item.name }}</TruncateMiddle>
                  </EditablePreview>
                  <EditableInput :maxlength="255 - renameName.suffix.length" class="bg-none! px-0 text-sm font-semibold focus-visible:ring-0 focus-visible:border-transparent!"/>

                </EditableArea>
              </Editable>
                <span v-if="renameEditing && renameName.suffix" class="shrink-0 text-sm text-foreground-muted">{{ renameName.suffix }}</span>

            </div>

            <!-- File metadata -->
            <FileMetadata :metadata="metadata"/>
          </template>

          <!-- No file selected -->
          <Empty v-else class="p-4 md:p-4">
            <EmptyHeader>
              <EmptyMedia>
                <Files class="size-10"/>
              </EmptyMedia>
                <EmptyTitle>No file selected</EmptyTitle>
                <EmptyDescription>Select a file to view its details.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </SidebarContent>
      </Sidebar>
    </div>
  </Transition>
</template>
