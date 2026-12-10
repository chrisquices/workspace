<script setup lang="ts">
import { Check, Plus } from "@lucide/vue";
import { computed, reactive, useTemplateRef, watch } from "vue";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Combobox, ComboboxAnchor, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxItemIndicator, ComboboxList, ComboboxViewport } from "workspace-packages/ui/combobox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "workspace-packages/ui/dialog";
import { toast } from "workspace-packages/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { addTags, tagOptions } from "@/actions/App/Http/Controllers/FileController";
import FileTags from "@/components/File/FileTags.vue";
import type { FileTagOption } from "@/types/space";

const props = defineProps<{
    uid: string
    disabled: boolean
}>();

const button = useTemplateRef<InstanceType<typeof Button>>("button");
const searchPanel = useTemplateRef<HTMLElement>("searchPanel");
const newFileTagsDialog = useInertiaHelperForm({
    config: {
        openable: true,
        minimumLoading: false,
    },
    form: {
        tagIds: [] as number[],

        handleSubmit(): void {
            if (this.processing) return;

            this.tagIds = tagPicker.selected.map(function (tag) {
                return tag.id;
            });
            if (!this.tagIds.length) return;

            this.submit();
        },

        submit(): void {
            this.post(addTags.url(props.uid), {
                only: ["items"],
                preserveScroll: true,
                preserveState: true,

                onSuccess: function () {
                    newFileTagsDialog.hide();
                    toast.success("Tags added");
                },

                onError: function (errors) {
                    toastFirstValidationError(errors);
                },
            });
        },
    },
});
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

        newFileTagsDialog.show();
    },

    openOptions(): void {
        tagPicker.listOpen = true;
    },

    restoreFocus(event: Event): void {
        const trigger = button.value?.$el;

        if (trigger instanceof HTMLElement && trigger.isConnected) {
            event.preventDefault();
            trigger.focus();
        }
    },

    async load(search: string, signal: AbortSignal): Promise<void> {
        try {
            const url = tagOptions.url(props.uid, {
                query: {
                    search: search,
                },
            });
            const response = await fetch(url, {
                headers: {
                    Accept: "application/json",
                },
                signal: signal,
            });

            if (!response.ok) {
                throw new Error("Could not load tags.");
            }

            const data = await response.json() as { tags: FileTagOption[] };

            if (!signal.aborted) {
                tagPicker.options = data.tags;
            }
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
</script>

<template>

    <!-- Add Tag -->
    <Tooltip>
        <TooltipTrigger as-child>

            <!-- Add Tag -->
            <Button ref="button" type="button" variant="ghost" variant-on-hover="ghost" size="icon-2xs" class="size-4 rounded-sm text-foreground-subtle" :disabled="props.disabled" aria-label="Add Tag" aria-haspopup="dialog" @click.exact="tagPicker.open">
                <Plus class="size-3.5" aria-hidden="true" />
                <span class="sr-only">Add Tag</span>
            </Button>
        </TooltipTrigger>

        <TooltipContent>Add Tag</TooltipContent>
    </Tooltip>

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
                        :disabled="newFileTagsDialog.processing">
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

                <FileTags
                    v-if="tagPicker.selected.length"
                    class="max-h-32 overflow-y-auto"
                    :tags="tagPicker.selected"
                    :is-active="false"
                    :disabled="false" />
            </div>

            <DialogFooter>

                <!-- Add Tag -->
                <Button type="button" variant="primary" size="default" :loading="newFileTagsDialog.processing" :disabled="!tagPicker.selected.length || newFileTagsDialog.processing" @click.exact="newFileTagsDialog.handleSubmit">
                    <span>Add Tag</span>
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>

<style></style>
