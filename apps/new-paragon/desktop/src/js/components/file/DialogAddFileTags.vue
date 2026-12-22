<script setup lang="ts">
import { Check, Plus } from "@lucide/vue";
import { computed, reactive, useTemplateRef, watch } from "vue";
import { Badge } from "@/components/primitives/badge";
import { Button } from "@/components/primitives/button";
import { Combobox, ComboboxAnchor, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxItemIndicator, ComboboxList, ComboboxViewport } from "@/components/primitives/combobox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/primitives/dialog";
import { toast } from "@/components/primitives/toast";
import FileTagList from "@/components/blocks/file/FileTagList.vue";
import type { FileTagOption } from "../../../bridge";

const props = defineProps<{
    uid: string
}>();

const addTagBadge = useTemplateRef<InstanceType<typeof Badge>>("addTagBadge");
const searchPanel = useTemplateRef<HTMLElement>("searchPanel");
// region --- Tag assignment
const newFileTagsDialog = reactive({
    isOpen: false,
    processing: false,
    error: "",

    setOpen(open: boolean) {
        if (newFileTagsDialog.processing) return;
        newFileTagsDialog.isOpen = open;
        newFileTagsDialog.error = "";
    },

    async handleSubmit() {
        if (this.processing || !tagPicker.selected.length) return;
        this.processing = true;
        this.error = "";
        try {
            const ids = tagPicker.selected.map(tag => tag.id);
            await window.webkit.messageHandlers.fileTags.postMessage({ action: "add", uid: props.uid, ids });
            this.isOpen = false;
            toast.success("Tags added");
        } catch (error) {
            this.error = error instanceof Error ? error.message : String(error);
        } finally {
            this.processing = false;
        }
    },
});
// endregion

// region --- Tag search and selection
const tagPicker = reactive({
    search: "",
    selected: [] as FileTagOption[],
    options: [] as FileTagOption[],
    listOpen: false,
    loading: false,
    failed: false,

    open(): void {
        tagPicker.search = "";
        tagPicker.selected = [];
        tagPicker.listOpen = false;

        newFileTagsDialog.setOpen(true);
    },

    openOptions(): void {
        tagPicker.listOpen = true;
    },

    restoreFocus(event: Event): void {
        const trigger = addTagBadge.value?.$el;

        if (trigger instanceof HTMLElement && trigger.isConnected) {
            event.preventDefault();
            trigger.focus();
        }
    },

    async load(search: string, signal: AbortSignal): Promise<void> {
        try {
            const tags = await window.webkit.messageHandlers.fileTags.postMessage({ action: "options", uid: props.uid, search });
            if (!signal.aborted) tagPicker.options = tags;
        } catch {
            if (!signal.aborted) {
                tagPicker.failed = true;
            }
        } finally {
            if (!signal.aborted) {
                tagPicker.loading = false;
            }
        }
    },
});

const searchMessage = computed(function () {
    if (tagPicker.failed) return "Could not load tags";

    return tagPicker.loading ? "Searching tags…" : "No matching tags";
});

watch(
    [
        function () { return newFileTagsDialog.isOpen; },
        function () { return tagPicker.search.trim(); },
    ],
    function ([open, search], _, onCleanup) {
        tagPicker.options = [];
        tagPicker.failed = false;
        tagPicker.loading = open;
        if (!open) return;

        const controller = new AbortController();
        const timer = window.setTimeout(
            function () {
                void tagPicker.load(search, controller.signal);
            },
            search ? 150 : 0,
        );

        onCleanup(function () {
            window.clearTimeout(timer);
            controller.abort();
        });
    },
);
// endregion
</script>

<template>

    <!-- Add Tag -->
    <Badge ref="addTagBadge" as="button" type="button" variant="outline" variant-on-hover="primary" aria-haspopup="dialog" @click.exact="tagPicker.open">
        <Plus aria-hidden="true" />
        <span>Add Tag</span>
    </Badge>

    <!-- New File Tags Dialog -->
    <Dialog
        :open="newFileTagsDialog.isOpen"
        :dismissible="!newFileTagsDialog.processing"
        :processing="newFileTagsDialog.processing"
        @update:open="newFileTagsDialog.setOpen">
        <DialogContent @close-auto-focus="tagPicker.restoreFocus">
            <DialogHeader>
                <DialogTitle>Add Tag</DialogTitle>
                <DialogDescription class="sr-only">Search and select existing tags to add to this file.</DialogDescription>
            </DialogHeader>

            <div class="flex flex-col gap-3">
                <div ref="searchPanel" class="flex flex-col gap-2">

                    <!-- Search tags -->
                    <Combobox
                        v-model="tagPicker.selected"
                        v-model:open="tagPicker.listOpen"
                        multiple
                        :disabled="newFileTagsDialog.processing" by="id">
                        <ComboboxAnchor class="rounded-md border border-border bg-input">
                            <ComboboxInput v-model="tagPicker.search" placeholder="Search tags…" maxlength="255" aria-label="Search tags" @click.exact="tagPicker.openOptions" @focus="tagPicker.openOptions" />
                        </ComboboxAnchor>

                        <ComboboxList :to="searchPanel ?? undefined" position="inline" class="max-h-48 w-full" aria-label="Available tags">
                            <ComboboxViewport class="max-h-40">
                                <ComboboxEmpty>{{ searchMessage }}</ComboboxEmpty>

                                <!-- Tag option -->
                                <ComboboxItem v-for="tag in tagPicker.options" :key="tag.id" :value="tag">
                                    <span>{{ tag.name }}</span>
                                    <span class="ml-auto text-xs text-foreground-subtle">{{ tag.category }}</span>
                                    <ComboboxItemIndicator>
                                        <Check class="size-4" aria-hidden="true" />
                                    </ComboboxItemIndicator>
                                </ComboboxItem>
                            </ComboboxViewport>
                        </ComboboxList>
                    </Combobox>
                </div>

                <FileTagList
                    v-if="tagPicker.selected.length"
                    ref="fileTagList"
                    key="file-tag-list"
                    class="max-h-32 overflow-y-auto"
                    :tags="tagPicker.selected" />
            </div>

            <p v-if="newFileTagsDialog.error" role="alert" class="text-sm text-destructive">{{ newFileTagsDialog.error }}</p>
            <DialogFooter>

                <!-- Add Tag -->
                <Button type="button" variant="primary" size="default" :loading="newFileTagsDialog.processing" :disabled="!tagPicker.selected.length || newFileTagsDialog.processing" @click.exact="newFileTagsDialog.handleSubmit()">
                    <span>Add Tag</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>

<style></style>
