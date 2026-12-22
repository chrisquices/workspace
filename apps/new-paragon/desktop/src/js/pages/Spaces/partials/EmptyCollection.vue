<script setup lang="ts">
import { collectionIcon } from "@/pages/Spaces/space-settings";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/primitives/empty";
import ActionNewFolder from "@/components/blocks/actions/ActionNewFolder.vue";
import ActionUploadFiles from "@/components/blocks/actions/ActionUploadFiles.vue";
import ActionUploadFolder from "@/components/blocks/actions/ActionUploadFolder.vue";

const props = defineProps<{
    icon: string | null
    showActions: boolean
    canUpload: boolean
}>();

const emit = defineEmits<{ uploadFiles: [], uploadFolder: [], newFolder: [] }>();
</script>

<template>

    <!-- This Collection is Empty -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia variant="icon">
                <component :is="collectionIcon(props.icon)" aria-hidden="true" />
            </EmptyMedia>

            <EmptyTitle>This Collection is Empty</EmptyTitle>
            <EmptyDescription v-if="props.showActions">Upload files or a folder, or create a new folder.</EmptyDescription>
        </EmptyHeader>

        <EmptyContent v-if="props.showActions" class="max-w-md flex-row flex-wrap justify-center gap-2">

            <!-- Upload Files -->
            <ActionUploadFiles
                ref="actionUploadFiles"
                key="action-upload-files"
                type="button"
                variant="secondary"
                title="Upload Files"
                aria-label="Upload Files"
                :tooltip="false"
                :disabled="!props.canUpload"
                @trigger="emit('uploadFiles')" />

            <!-- Upload Folder -->
            <ActionUploadFolder
                ref="actionUploadFolder"
                key="action-upload-folder"
                type="button"
                variant="secondary"
                title="Upload Folder"
                aria-label="Upload Folder"
                :tooltip="false"
                :disabled="!props.canUpload"
                @trigger="emit('uploadFolder')" />

            <!-- New Folder -->
            <ActionNewFolder
                ref="actionNewFolder"
                key="action-new-folder"
                type="button"
                variant="secondary"
                title="New Folder"
                aria-label="New Folder"
                :tooltip="false"
                @trigger="emit('newFolder')" />
        </EmptyContent>
    </Empty>
</template>

<style></style>
