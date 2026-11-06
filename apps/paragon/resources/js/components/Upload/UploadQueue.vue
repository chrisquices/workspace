<script setup lang="ts">
import { Check, RotateCw, X } from '@lucide/vue';
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentGroup, AttachmentMedia, AttachmentTitle } from 'workspace-packages/ui/attachment';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from 'workspace-packages/ui/empty';
import { Spinner } from 'workspace-packages/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from 'workspace-packages/ui/tooltip';
import FileName from '@/components/FileName.vue';
import type { UploadFile } from '@/components/Upload/types';

// region --- Upload Queue -----------------------------------------------------------------------------------------------------------------

const props = defineProps<{
  files: readonly UploadFile[];
}>();

const emit = defineEmits<{
  cancel: [id: string];
  retry: [id: string];
}>();

const states = {
  queued: { label: 'Queued', attachment: 'idle' },
  uploading: { label: 'Uploading', attachment: 'uploading' },
  completed: { label: 'Completed', attachment: 'done' },
  failed: { label: 'Failed', attachment: 'error' },
} as const;
function handleFileAction(file: UploadFile): void {
  if (file.state === 'completed') return;

  if (file.state === 'failed') {
    emit('retry', file.id);
  } else {
    emit('cancel', file.id);
  }
}

// endregion
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">

    <!-- No uploads to show -->
    <Empty v-if="!props.files.length" role="status">
      <EmptyHeader>
        <EmptyTitle>No uploads to show</EmptyTitle>
        <EmptyDescription>Files matching this filter will appear here.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <!-- Upload queue -->
    <div v-else class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <AttachmentGroup role="list" class="flex-col gap-0 overflow-x-hidden p-0">

        <!-- Uploaded file -->
        <Attachment
          v-for="file in props.files"
          :key="file.id"
          :state="states[file.state].attachment"
          role="listitem"
          class="w-full flex-nowrap h-18 gap-3 rounded-none border-0 border-b border-border-faint bg-transparent last:border-b-0 has-data-[slot=attachment-content]:px-4 has-data-[slot=attachment-content]:py-4 has-data-[slot=attachment-media]:p-4 data-[state=error]:bg-destructive/5">
          <AttachmentMedia :variant="file.thumbnailUrl ? 'image' : 'icon'">
            <img v-if="file.thumbnailUrl" :src="file.thumbnailUrl" alt="preview"/>
            <component :is="file.icon" v-else />
          </AttachmentMedia>

          <AttachmentContent>
            <AttachmentTitle :title="file.name"> <FileName class="w-full">{{ file.name }}</FileName> </AttachmentTitle>
            <AttachmentDescription class="mt-1"> <div class="flex items-center gap-1.5"> <component :is="file.icon" class="size-3" /> <span>•</span> <span>{{ file.sizeFormatted }}</span> <!--                <span class="ml-auto">{{ states[file.state].label }}</span>--> </div> </AttachmentDescription>
          </AttachmentContent>

          <AttachmentActions class="self-center gap-2 pr-0">

            <!-- Upload action -->
            <AttachmentAction :title="file.error" class="w-auto min-w-8 gap-2" @click="handleFileAction(file)">
              <span v-if="file.state === 'uploading' && file.progress !== undefined" class="text-xs tabular-nums text-foreground-muted">{{ file.progress }}%</span>

              <!-- Upload status -->
              <Tooltip>
              <TooltipTrigger as-child>
                <span class="flex items-center justify-center">

                  <!-- Uploading -->
                  <Spinner v-if="file.state === 'uploading'" class="size-4 motion-reduce:animate-none" />
                  <RotateCw v-else-if="file.state === 'failed'" class="size-4" />
                  <Check v-else-if="file.state === 'completed'" class="size-4 text-success" />
                  <X v-else class="size-4" />
                </span>
              </TooltipTrigger>

              <TooltipContent>
                {{ file.state === 'completed' ? 'Completed' : file.state === 'failed' ? 'Retry upload' : 'Cancel upload' }}
                <span v-if="file.state === 'failed' && file.error" class="mt-1 block max-w-64 font-normal">{{ file.error }}</span>
              </TooltipContent>
            </Tooltip>
            </AttachmentAction>
          </AttachmentActions>
        </Attachment>
      </AttachmentGroup>
    </div>
  </div>
</template>
