<script setup lang="ts">
import { Folder, Plus } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "workspace-packages/ui/empty";
import type { SpaceCollection } from "@/types/space";

const props = defineProps<{
    collections: SpaceCollection[]
}>();

const emit = defineEmits<{ "new-collection": [], "open-collection": [uid: string] }>();
</script>

<template>

    <!-- Collection empty state -->
    <Empty>
        <EmptyHeader>
            <EmptyTitle>{{ props.collections.length ? 'Choose a collection' : 'Create your first collection' }}</EmptyTitle>
            <EmptyDescription>{{ props.collections.length ? 'Collections contain folders. Open a collection to organize its folders and files.' : 'Keep related files and folders together.' }}</EmptyDescription>
        </EmptyHeader>

        <EmptyContent>

            <!-- Open Collection -->
            <Button v-for="collection in props.collections" :key="collection.uid" type="button" variant="secondary" size="default" class="w-full justify-start" @click.exact="emit('open-collection', collection.uid)">
                <Folder />
                <span class="sr-only">Open Collection</span>
                <span class="truncate">{{ collection.name }}</span>
            </Button>

            <!-- New Collection -->
            <Button type="button" variant="primary" size="default" @click.exact="emit('new-collection')">
                <Plus />
                <span>New Collection</span>
            </Button>
        </EmptyContent>
    </Empty>
</template>

<style></style>
