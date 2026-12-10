<script setup lang="ts">
import { Layers } from "@lucide/vue";
import { Button } from "workspace-packages/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "workspace-packages/ui/empty";

const props = defineProps<{ hasCollections: boolean }>();
const emit = defineEmits<{ newCollection: [] }>();
</script>

<template>
    <Empty>
        <EmptyHeader>
            <EmptyTitle>{{ props.hasCollections ? "Choose a collection from the sidebar." : "Create your first collection" }}</EmptyTitle>
        </EmptyHeader>

        <EmptyContent v-if="!props.hasCollections">
            <!-- New Collection -->
            <Button type="button" variant="primary" @click="emit('newCollection')">
                <Layers aria-hidden="true" />
                <span>New Collection</span>
            </Button>
        </EmptyContent>
    </Empty>
</template>
