<script setup lang="ts">
import { LibraryBig, Plus, Upload } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";

const props = defineProps<{
    uploadDisabled: boolean
}>();

const emit = defineEmits<{
    "new-folder": []
    "upload": []
}>();
</script>

<template>

    <!-- The library is empty -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia>
                <LibraryBig class="size-10" />
            </EmptyMedia>

            <EmptyTitle>The library is empty</EmptyTitle>
        </EmptyHeader>

        <EmptyContent class="max-w-none flex-row justify-center">

            <!-- New Folder -->
            <Button type="button" variant="primary" size="default" title="New Folder" aria-label="New Folder" @click.exact="emit('new-folder')">
                <Plus />
                <span>New Folder</span>
            </Button>

            <!-- Upload Files -->
            <Button type="button" variant="secondary" size="default" :disabled="props.uploadDisabled" title="Upload Files" aria-label="Upload Files" @click="emit('upload')">
                <Upload />
                <span>Upload Files</span>
            </Button>
        </EmptyContent>
    </Empty>
</template>

<style></style>
