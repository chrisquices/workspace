<script setup lang="ts">
import { Check, RotateCw, X } from '@lucide/vue';
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
} from 'workspace-packages/ui/attachment';
import { Badge } from 'workspace-packages/ui/badge';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from 'workspace-packages/ui/empty';
import { Spinner } from 'workspace-packages/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from 'workspace-packages/ui/tooltip';
import { TruncateMiddle } from 'workspace-packages/ui/truncate-middle';
import type { UploadFile } from './types';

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
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">

    <!-- Empty upload queue -->
    <Empty v-if="!props.files.length" role="status">
      <EmptyHeader>
        <EmptyTitle>No uploads to show</EmptyTitle>
        <EmptyDescription>Files matching this filter will appear here.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <!-- Upload queue -->
    <div v-else class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <AttachmentGroup role="list" aria-label="Upload files" class="flex-col gap-0 overflow-x-hidden p-0">
        <Attachment
          v-for="file in props.files"
          :key="file.id"
          :state="states[file.state].attachment"
          role="listitem"
          class="w-full flex-nowrap h-18 gap-3 rounded-none border-0 border-b border-border-faint bg-transparent last:border-b-0 has-data-[slot=attachment-content]:px-4 has-data-[slot=attachment-content]:py-4 has-data-[slot=attachment-media]:p-4 data-[state=error]:bg-destructive/5"
        >
          <AttachmentMedia :variant="file.thumbnailUrl ? 'image' : 'icon'">
            <img v-if="file.thumbnailUrl" :src="file.thumbnailUrl" alt="preview"/>
            <component :is="file.icon" v-else aria-hidden="true" />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle :title="file.name">
              <TruncateMiddle class="w-full">{{ file.name }}</TruncateMiddle>
            </AttachmentTitle>
            <AttachmentDescription class="mt-1">
              <div class="flex items-center gap-1.5">
                <component :is="file.icon" class="size-3" />
                <span>•</span>
                <span>{{ file.sizeFormatted }}</span>
<!--                <span class="ml-auto">{{ states[file.state].label }}</span>-->
              </div>
            </AttachmentDescription>
          </AttachmentContent>
          <AttachmentActions class="self-center gap-2 pr-0">
            <span v-if="file.state === 'uploading' && file.progress !== undefined" class="text-xs tabular-nums text-foreground-muted">
              {{ file.progress }}%
            </span>
            <Tooltip>
              <TooltipTrigger as-child>
                <AttachmentAction
                  v-if="file.state !== 'completed'"
                  :aria-label="`${file.state === 'failed' ? 'Retry' : 'Cancel'} ${file.name}`"
                  @click="file.state === 'failed' ? emit('retry', file.id) : emit('cancel', file.id)"
                >
                  <Spinner v-if="file.state === 'uploading'" class="size-4 motion-reduce:animate-none" aria-hidden="true" />
                  <RotateCw v-else-if="file.state === 'failed'" class="size-4" aria-hidden="true" />
                  <X v-else class="size-4" aria-hidden="true" />
                </AttachmentAction>
                <span
                  v-else
                  tabindex="0"
                  :aria-label="`Completed: ${file.name}`"
                  class="flex size-control-height-sm shrink-0 items-center justify-center rounded-md text-success outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <Check class="size-4" aria-hidden="true" />
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {{ file.state === 'completed' ? 'Completed' : file.state === 'failed' ? 'Retry upload' : 'Cancel upload' }}
                <span v-if="file.state === 'failed' && file.error" class="mt-1 block max-w-64 font-normal">{{ file.error }}</span>
              </TooltipContent>
            </Tooltip>
          </AttachmentActions>
        </Attachment>
      </AttachmentGroup>
    </div>
  </div>
</template>
