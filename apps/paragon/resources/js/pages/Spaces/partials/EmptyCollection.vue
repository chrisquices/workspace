<script setup lang="ts">
import { FolderPlus, FolderUp } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "workspace-packages/ui/empty";

const props = defineProps<{
    uploadDisabled: boolean
}>();

const emit = defineEmits<{ "new-folder": [], "upload-folder": [] }>();
</script>

<template>

    <!-- The collection is empty -->
    <Empty>
        <EmptyHeader>
            <EmptyTitle>The collection is empty</EmptyTitle>
            <EmptyDescription>Create a folder or upload a folder to get started. Files are stored inside folders.</EmptyDescription>
        </EmptyHeader>

        <EmptyContent class="max-w-none flex-row justify-center">

            <!-- New Folder -->
            <Button type="button" variant="primary" size="default" @click.exact="emit('new-folder')">
                <FolderPlus />
                <span>New Folder</span>
            </Button>

            <!-- Upload Folder -->
            <Button type="button" variant="secondary" size="default" :disabled="props.uploadDisabled" @click.exact="emit('upload-folder')">
                <FolderUp />
                <span>Upload Folder</span>
            </Button>
        </EmptyContent>
    </Empty>
</template>

<style></style>
