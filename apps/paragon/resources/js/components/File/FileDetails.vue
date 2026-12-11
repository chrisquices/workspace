<script setup lang="ts">
import { router } from "@inertiajs/vue3";
import { Check, ChevronDown, Pencil } from "@lucide/vue";
import { computed, reactive, watch } from "vue";
import { toastFirstValidationError } from "workspace-packages/inertia-helper";
import { Button } from "workspace-packages/ui/button";
import { Caption } from "workspace-packages/ui/caption";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "workspace-packages/ui/collapsible";
import { toast } from "workspace-packages/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "workspace-packages/ui/tooltip";
import { updateTags } from "@/actions/App/Http/Controllers/FileController";
import DialogAddFileTags from "@/components/File/DialogAddFileTags.vue";
import FileActions from "@/components/File/FileActions.vue";
import FileProperties from "@/components/File/FileProperties.vue";
import FileTags from "@/components/File/FileTags.vue";
import FileTools from "@/components/File/FileTools.vue";
import type { FileTag, SpaceItem } from "@/types/space";

const props = defineProps<{
    file: Pick<SpaceItem, "uid" | "name"> & Partial<Pick<SpaceItem, "type" | "metadata">>
    isTrash: boolean
    tags: readonly FileTag[]
    collapsedSections: string[]
}>();

const emit = defineEmits<{
    "update:collapsedSections": [value: string[]]
    "open-file-viewer": [uid: string]
    "rename": [uid: string]
    "download": [uid: string]
    "delete-file": [uid: string]
}>();

const tagEditing = reactive({
    active: false,
    saving: false,
    removedTags: [] as FileTag[],

    toggle(): void {
        if (tagEditing.saving) return;

        if (!tagEditing.active) {
            tagEditing.active = true;
            return;
        }

        if (!tagEditing.removedTags.length) {
            tagEditing.reset();

            return;
        }

        router.visit(updateTags(props.file.uid), {
            data: {
                removedTags: tagEditing.removedTags.slice(),
            },
            only: ["items"],
            preserveScroll: true,
            preserveState: true,

            onStart: function () {
                tagEditing.saving = true;
            },

            onSuccess: function () {
                tagEditing.reset();
                toast.success("Tags updated");
            },

            onError: function (errors) {
                toastFirstValidationError(errors);
            },

            onNetworkError: function () {
                toast.error("Unable to update tags. Try again.");

                return false;
            },

            onFinish: function () {
                tagEditing.saving = false;
            },
        });
    },

    remove(tag: FileTag): void {
        if (tagEditing.active && !tagEditing.saving) {
            tagEditing.removedTags.push(tag);
        }
    },

    reset(): void {
        tagEditing.active = false;
        tagEditing.removedTags = [];
    },
});

const visibleTags = computed(function () {
    return props.tags.filter(function (tag) {
        return !tagEditing.removedTags.some(function (removedTag) {
            return removedTag.name === tag.name && removedTag.category === tag.category;
        });
    });
});
const showAddTags = computed(function () {
    return !props.isTrash && props.file.type !== "folder" && !props.collapsedSections.includes("tags");
});
const detailsSections = reactive({
    entries: [
        {
            id: "actions",
            label: "Actions",
        },
        {
            id: "properties",
            label: "Properties",
        },
        {
            id: "tools",
            label: "Tools",
        },
        {
            id: "tags",
            label: "Tags",
        },
    ],

    setOpen(sectionId: string, open: boolean): void {
        if (open) {
            emit("update:collapsedSections", props.collapsedSections.filter(function (id) {
                return id !== sectionId;
            }));
        } else if (!props.collapsedSections.includes(sectionId)) {
            if (sectionId === "tags") {
                tagEditing.reset();
            }

            emit("update:collapsedSections", [...props.collapsedSections, sectionId]);
        }
    },
});

watch(
    [
        function () {
            return props.file.uid;
        },
        function () {
            return props.tags.length > 0;
        },
    ],
    function () {
        tagEditing.reset();
    },
);
</script>

<template>
    <div class="flex flex-col gap-4">
        <div v-for="section in detailsSections.entries" :key="section.id" class="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center">

            <!-- Section heading -->
            <Collapsible class="contents" :open="!props.collapsedSections.includes(section.id)" @update:open="detailsSections.setOpen(section.id, $event)">
                <CollapsibleTrigger class="group col-span-full row-start-1 grid h-4 cursor-pointer grid-cols-subgrid items-center rounded-sm text-left focus-visible:outline-2 focus-visible:outline-ring">
                    <span class="flex items-center gap-3">

                        <!-- Section heading -->
                        <Caption>
                            <span class="sr-only" aria-hidden="true">Section heading</span>
                            <span>{{ section.label }}</span>
                        </Caption>

                        <span class="flex-1 border-t border-border-faint" aria-hidden="true" />
                    </span>

                    <ChevronDown class="col-start-3 ml-3 size-4 text-foreground-subtle transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                </CollapsibleTrigger>

                <CollapsibleContent class="col-span-full row-start-2 *:pt-4 motion-reduce:animate-none">
                    <FileActions
                        v-if="section.id === 'actions'"
                        :file="props.file"
                        @open-file-viewer="emit('open-file-viewer', $event)"
                        :is-trash="props.isTrash"
                        @rename="emit('rename', $event.uid)"
                        @download="emit('download', $event.uid)"
                        @delete-file="emit('delete-file', $event.uid)" />

                    <FileProperties v-else-if="section.id === 'properties'" :properties="props.file.metadata ?? { Name: props.file.name }" />
                    <FileTags
                        v-else-if="section.id === 'tags'"
                        :key="props.file.uid"
                        :tags="visibleTags"
                        collapsible
                        :is-active="tagEditing.active"
                        :disabled="tagEditing.saving"
                        @select="tagEditing.remove" />

                    <FileTools v-else />
                </CollapsibleContent>
            </Collapsible>

            <div v-if="section.id === 'tags' && (showAddTags || props.tags.length > 0)" class="col-start-2 row-start-1 z-10 flex items-center gap-2 has-[button]:ml-3">
                <DialogAddFileTags
                    v-if="showAddTags"
                    :key="props.file.uid"
                    :uid="props.file.uid"
                    :disabled="tagEditing.saving" />

                <!-- Remove tags -->
                <Tooltip v-if="props.tags.length > 0">
                    <Transition
                        enter-active-class="transition-opacity duration-100 ease-out motion-reduce:transition-none"
                        enter-from-class="opacity-0"
                        leave-active-class="pointer-events-none transition-opacity duration-100 ease-in motion-reduce:transition-none"
                        leave-to-class="opacity-0">
                        <TooltipTrigger v-if="!props.collapsedSections.includes(section.id)" as-child>

                            <!-- Remove tags -->
                            <Button type="button" variant="ghost" variant-on-hover="ghost" size="icon-2xs" class="size-4 rounded-sm text-foreground-subtle" :disabled="tagEditing.saving" :aria-label="tagEditing.active ? 'Save tags' : 'Remove tags'" :aria-busy="tagEditing.saving" @click.exact="tagEditing.toggle">
                                <Check v-if="tagEditing.active" class="size-3.5" aria-hidden="true" />
                                <Pencil v-else class="size-3.5" aria-hidden="true" />
                                <span class="sr-only">Remove tags</span>
                            </Button>
                        </TooltipTrigger>
                    </Transition>

                    <TooltipContent>{{ tagEditing.active ? "Save tags" : "Remove tags" }}</TooltipContent>
                </Tooltip>
            </div>
        </div>
    </div>
</template>

<style></style>
