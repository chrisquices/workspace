<script setup lang="ts">
import { FolderPlus, FolderUp, Upload } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "workspace-packages/ui/empty";
import type { SpaceFileActions } from "@/types/space";

const props = defineProps<{
    fileActions: SpaceFileActions
}>();
</script>

<template>

    <!-- The collection is empty -->
    <Empty>
        <EmptyHeader>
            <EmptyTitle>The collection is empty</EmptyTitle>
            <EmptyDescription>Import files to get started</EmptyDescription>
        </EmptyHeader>

        <EmptyContent class="max-w-md flex-row flex-wrap justify-center gap-2">

            <!-- Upload Files -->
            <Button type="button" variant="primary" size="default" :disabled="props.fileActions.uploadFiles.disabled" @click.exact="props.fileActions.uploadFiles.run()">
                <Upload aria-hidden="true" />
                <span>Upload Files</span>
            </Button>

            <!-- Upload Folder -->
            <Button type="button" variant="secondary" size="default" :disabled="props.fileActions.uploadFolder.disabled" @click.exact="props.fileActions.uploadFolder.run()">
                <FolderUp aria-hidden="true" />
                <span>Upload Folder</span>
            </Button>

            <!-- New Folder -->
            <Button type="button" variant="secondary" size="default" :disabled="props.fileActions.newFolder.disabled" @click.exact="props.fileActions.newFolder.run()">
                <FolderPlus aria-hidden="true" />
                <span>New Folder</span>
            </Button>
        </EmptyContent>
    </Empty>
</template>

<style></style>
