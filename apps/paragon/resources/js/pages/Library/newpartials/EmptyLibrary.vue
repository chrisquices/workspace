<script setup lang="ts">
import { Image, Plus } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "workspace-packages/ui/empty";

const emit = defineEmits<{
    "new-folder": [];
}>();
</script>

<template>
    <Empty>
        <EmptyHeader>
            <EmptyMedia>
                <Image class="size-10" />
            </EmptyMedia>
            <EmptyTitle>The library is empty</EmptyTitle>
        </EmptyHeader>
        <EmptyContent class="max-w-none flex-row justify-center">
            <!-- New Folder -->
            <Button type="button" variant="primary" size="default" title="New Folder" aria-label="New Folder" @click.exact="emit('new-folder')">
                <Plus />
                <span>New Folder</span>
            </Button>
        </EmptyContent>
    </Empty>
</template>
