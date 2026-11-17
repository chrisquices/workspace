<script setup lang="ts">
import { RotateCcw, Trash2 } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { Field, FieldContent, FieldLabel } from "workspace-packages/ui/field";
import { FileMetadata } from "workspace-packages/ui/file-metadata";
import { Sidebar, SidebarContent } from "workspace-packages/ui/sidebar";
import { Textarea } from "workspace-packages/ui/textarea";
import ItemThumbnail from "@/pages/Generations/partials/ItemThumbnail.vue";
import type { Generation } from "@/types/generation";

const props = defineProps<{
    generation: Generation | null
    processingRetry: boolean
    processingDelete: boolean
}>();

const emit = defineEmits<{
    close: []
    closeAutoFocus: [event: Event]
    retry: [generation: Generation]
    delete: [generation: Generation]
}>();

function handleOpenChange(open: boolean): void {
    if (!open) emit("close");
}
</script>

<template>
    <!-- Generation details Dialog -->
    <Dialog
        :open="props.generation !== null"
        :dismissible="true"
        :processing="false"
        @update:open="handleOpenChange">
        <DialogContent class="flex max-w-5xl flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl" @close-auto-focus="emit('closeAutoFocus', $event)">
            <template v-if="props.generation">
                <DialogHeader class="shrink-0 border-b border-border p-6 pr-14">
                    <DialogTitle class="break-all text-left">{{ props.generation.providerGenerationId ?? 'Awaiting provider ID' }}</DialogTitle>
                    <DialogDescription class="sr-only">Generated image, prompt, and generation details.</DialogDescription>
                </DialogHeader>

                <div class="flex min-h-0 flex-col overflow-y-auto md:h-[min(42rem,75dvh)] md:flex-row md:overflow-hidden">
                    <div class="relative h-72 min-w-0 shrink-0 bg-surface-muted md:h-full md:flex-1">
                        <ItemThumbnail :generation="props.generation" fit="contain" />
                    </div>

                    <Sidebar side="right" collapsible="none" class="h-auto w-full min-w-0 border-t border-border md:h-full md:w-96 md:border-t-0 md:border-l">
                        <SidebarContent class="gap-6 p-6">
                            <Field orientation="vertical">
                                <FieldLabel for="generation-details-prompt">Prompt</FieldLabel>
                                <FieldContent>
                                    <Textarea id="generation-details-prompt" :model-value="props.generation.prompt" disabled class="min-h-32 max-h-64 resize-none disabled:cursor-default disabled:opacity-100" />
                                </FieldContent>
                            </Field>

                            <FileMetadata :metadata="props.generation.metadata" class="[&_dt]:whitespace-normal [&_dd]:whitespace-normal" />

                            <p v-if="props.generation.errorMessage" role="status" class="text-sm text-destructive">{{ props.generation.errorMessage }}</p>
                        </SidebarContent>
                    </Sidebar>
                </div>

                <DialogFooter class="shrink-0 flex-row items-center justify-between border-t border-border p-4 sm:justify-between">
                    <div class="flex items-center gap-2">
                        <Button type="button" variant="outline" :disabled="props.processingRetry" @click.exact="emit('retry', props.generation)">
                            <RotateCcw aria-hidden="true" />
                            <span>Retry</span>
                        </Button>
                        <Button type="button" variant="destructive" :disabled="props.processingDelete" @click.exact="emit('delete', props.generation)">
                            <Trash2 aria-hidden="true" />
                            <span>Delete</span>
                        </Button>
                    </div>

                    <DialogClose as-child>
                        <Button type="button" variant="outline">Close</Button>
                    </DialogClose>
                </DialogFooter>
            </template>
        </DialogContent>
    </Dialog>
</template>

<style></style>
