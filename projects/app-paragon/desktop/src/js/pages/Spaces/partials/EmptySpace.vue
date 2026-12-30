<script setup lang="ts">
import { Lens } from "@lucide/vue";
import { computed } from "vue";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/primitives/empty";
import ActionNewCollection from "@/components/blocks/actions/ActionNewCollection.vue";

const props = defineProps<{
    showActions: boolean
    hasCollections: boolean
}>();

const emit = defineEmits<{ newCollection: [] }>();

const title = computed(() => {
    if (props.hasCollections) return "Select a collection";

    return props.showActions ? "Create your first collection" : "This space is empty";
});
</script>

<template>

    <!-- Collection selection or creation -->
    <Empty>
        <EmptyHeader>
            <EmptyMedia variant="icon">
                <Lens aria-hidden="true" />
            </EmptyMedia>

            <EmptyTitle>{{ title }}</EmptyTitle>
            <EmptyDescription v-if="props.showActions">{{ props.hasCollections ? "Collections are listed in the left sidebar" : "Click the action below to get started" }}</EmptyDescription>
        </EmptyHeader>

        <EmptyContent v-if="props.showActions && !props.hasCollections">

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
