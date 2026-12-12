<script setup lang="ts">
import { LibraryBig } from "@lucide/vue";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "workspace-packages/ui/empty";
import ActionNewCollection from "@/components/Actions/ActionNewCollection.vue";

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
            <ActionNewCollection
                ref="actionNewCollection"
                key="action-new-collection"
                type="button"
                variant="secondary"
                size="default"
                title="New Collection"
                :tooltip="false"
                @trigger="emit('newCollection')" />
        </EmptyContent>
    </Empty>
</template>

<style></style>
