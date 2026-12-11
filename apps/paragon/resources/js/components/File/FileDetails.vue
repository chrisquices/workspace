<script setup lang="ts">
import { ChevronDown } from "@lucide/vue";
import { reactive } from "vue";
import { Caption } from "workspace-packages/ui/caption";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "workspace-packages/ui/collapsible";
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
            emit("update:collapsedSections", [...props.collapsedSections, sectionId]);
        }
    },
});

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

                    <FileProperties v-else-if="section.id === 'properties'" :selected-file="props.file" />

                    <FileTags
                        v-else-if="section.id === 'tags'"
                        ref="fileTags"
                        :key="`file-tags-${props.file.uid}`"
                        :selected-file="{ uid: props.file.uid, tags: props.tags }" />
                    <FileTools v-else />
                </CollapsibleContent>
            </Collapsible>

        </div>
    </div>
</template>

<style></style>
