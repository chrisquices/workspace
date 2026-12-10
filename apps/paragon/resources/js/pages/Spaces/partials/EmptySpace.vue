<script setup lang="ts">
import { Layers, LibraryBig } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "workspace-packages/ui/empty";

const props = defineProps<{
    hasCollections: boolean
}>();

const emit = defineEmits<{ newCollection: [] }>();
</script>

<template>

    <!-- Collection selection or creation -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia variant="icon">
                <LibraryBig aria-hidden="true" />
            </EmptyMedia>

            <EmptyTitle>{{ props.hasCollections ? "Select a collection" : "Create your first collection" }}</EmptyTitle>
            <EmptyDescription>{{ props.hasCollections ? "Collections are listed in the left sidebar" : "Click the action below to get started" }}</EmptyDescription>
        </EmptyHeader>

        <EmptyContent v-if="!props.hasCollections">

            <!-- New Collection -->
            <Button type="button" variant="primary" size="default" @click.exact="emit('newCollection')">
                <Layers aria-hidden="true" />
                <span>New Collection</span>
            </Button>
        </EmptyContent>
    </Empty>
</template>

<style></style>
