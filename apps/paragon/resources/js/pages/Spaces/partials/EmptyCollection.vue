<script setup lang="ts">
import { Layers } from "@lucide/vue";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";
import ActionNewFolder from "@/pages/Spaces/partials/ActionNewFolder.vue";
import ActionUploadFiles from "@/pages/Spaces/partials/ActionUploadFiles.vue";
import ActionUploadFolder from "@/pages/Spaces/partials/ActionUploadFolder.vue";

const props = defineProps<{
    canUpload: boolean
}>();

const emit = defineEmits<{ uploadFiles: [], uploadFolder: [], newFolder: [] }>();
</script>

<template>

    <!-- This collection is empty -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia variant="icon">
                <Layers aria-hidden="true" />
            </EmptyMedia>

            <EmptyTitle>This collection is empty</EmptyTitle>
            <EmptyDescription>Upload files or a folder, or create a new folder.</EmptyDescription>
        </EmptyHeader>

        <EmptyContent class="max-w-md flex-row flex-wrap justify-center gap-2">
            <ActionUploadFiles
                ref="actionUploadFiles"
                key="action-upload-files"
                type="button"
                variant="secondary"
                :disabled="!props.canUpload"
                @trigger="emit('uploadFiles')" />

            <ActionUploadFolder
                ref="actionUploadFolder"
                key="action-upload-folder"
                type="button"
                variant="secondary"
                :disabled="!props.canUpload"
                @trigger="emit('uploadFolder')" />

            <ActionNewFolder
                ref="actionNewFolder"
                key="action-new-folder"
                type="button"
                variant="secondary"
                @trigger="emit('newFolder')" />
        </EmptyContent>
    </Empty>
</template>

<style></style>
