<script setup lang="ts">
import { Check, RotateCw, X } from "@lucide/vue";
import { reactive } from "vue";
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentGroup, AttachmentMedia, AttachmentTitle } from "@/components/primitives/attachment";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/primitives/empty";
import { ScrollArea } from "@/components/primitives/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/primitives/tooltip";
import { TruncateMiddle } from "@/components/primitives/truncate-middle";
import type { UploadFile } from "@/components/blocks/upload-panel/types";

// region --- Upload Queue ---------------------------------------------------------------------------------------------
const props = defineProps<{
    files: readonly UploadFile[]
}>();

const emit = defineEmits<{
    cancel: [id: string]
    retry: [id: string]
}>();

const queue = reactive({
    states: {
        queued: {
            label: "Queued",
            attachment: "idle",
        },
        uploading: {
            label: "Uploading",
            attachment: "uploading",
        },
        completed: {
            label: "Completed",
            attachment: "done",
        },
        failed: {
            label: "Failed",
            attachment: "error",
        },
    } as const,

    actionLabel(file: UploadFile): string {
        if (file.state === "completed") return "Completed";
        if (file.state === "failed") return "Retry upload";

        return "Cancel upload";
    },

    handleFileAction(file: UploadFile): void {
        if (file.state === "completed") return;

        if (file.state === "failed") {
            emit("retry", file.id);
        } else {
            emit("cancel", file.id);
        }
    },
});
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
        <ScrollArea v-else class="h-0 min-h-0 flex-1 [&_[data-slot=scroll-area-viewport]]:overscroll-contain">
            <AttachmentGroup class="flex-col gap-0 overflow-x-hidden p-0" role="list">

                <!-- Uploaded file -->
                <Attachment
                    v-for="file in props.files"
                    :key="file.id"
                    class="isolate w-full flex-nowrap min-h-14.5 gap-2.5 overflow-hidden rounded-none border-0 border-b border-solid border-border-faint bg-transparent last:border-b-0 has-data-[slot=attachment-content]:px-3.5 has-data-[slot=attachment-content]:py-2.5 has-data-[slot=attachment-media]:p-3.5 has-data-[slot=attachment-media]:py-2.5 data-[state=error]:bg-destructive/5 before:pointer-events-none before:absolute before:inset-y-0 before:left-0 before:-z-10 before:w-(--upload-progress) before:bg-accent/10 after:pointer-events-none after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-(--upload-progress) after:bg-accent"
                    :style="{ '--upload-progress': `${file.state === 'uploading' ? Math.min(100, Math.max(0, file.progress ?? 0)) : 0}%` }"
                    :state="queue.states[file.state].attachment"
                    role="listitem">
                    <AttachmentMedia :variant="file.thumbnailUrl ? 'image' : 'icon'" class="size-8 bg-transparent">
                        <img v-if="file.thumbnailUrl" :src="file.thumbnailUrl" alt="">
                        <component v-else :is="file.icon" />
                    </AttachmentMedia>

                    <AttachmentContent>
                        <AttachmentTitle :title="file.name">

                            <!-- File name -->
                            <TruncateMiddle class="w-full">{{ file.name }}</TruncateMiddle>
                        </AttachmentTitle>

                        <AttachmentDescription class="mt-1 text-xs tabular-nums">{{ file.sizeFormatted }} · {{ file.state === 'uploading' && file.progress !== undefined ? `${file.progress}%` : queue.states[file.state].label }}</AttachmentDescription>
                    </AttachmentContent>

                    <AttachmentActions class="self-center gap-2 pr-0">

                        <!-- Upload action -->
                        <AttachmentAction class="size-8 shrink-0" :title="file.error ?? queue.actionLabel(file)" @click.exact="queue.handleFileAction(file)">

                            <!-- Upload status -->
                            <Tooltip>
                                <TooltipTrigger as-child>
                                    <span class="flex items-center justify-center">

                                        <!-- Upload action icon -->
                                        <RotateCw v-if="file.state === 'failed'" />
                                        <Check v-else-if="file.state === 'completed'" class="text-success" />
                                        <X v-else />
                                    </span>
                                </TooltipTrigger>

                                <TooltipContent>
                                    {{ queue.actionLabel(file) }}
                                    <span v-if="file.state === 'failed' && file.error" class="mt-1 block max-w-64 font-normal">{{ file.error }}</span>
                                </TooltipContent>
                            </Tooltip>
                        </AttachmentAction>
                    </AttachmentActions>
                </Attachment>
            </AttachmentGroup>
        </ScrollArea>
    </div>
</template>

<style></style>
