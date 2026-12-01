<script setup lang="ts">
import { computed } from "vue";
import { Editable, EditableArea, EditableInput, EditablePreview } from "workspace-packages/ui/editable";
import type { ViewerFile } from "@/components/Viewer/types";
import { splitRenameFileName, useRenameFileForm } from "@/lib/files-rename";

const props = defineProps<{
    file?: ViewerFile | null
}>();

const nameParts = computed(function () {
    return props.file ? splitRenameFileName(props.file) : null;
});
const renameFileForm = useRenameFileForm();
</script>

<template>
    <h2 data-slot="viewer-header-title" class="min-w-0 flex-1" :title="props.file?.name" :aria-label="props.file?.name">
        <!-- Rename File -->
        <Editable
            v-if="props.file && nameParts"
            :key="props.file.uid"
            as="span"
            :model-value="nameParts.name"
            :max-length="255 - nameParts.suffix.length"
            :disabled="renameFileForm.processing"
            activation-mode="focus"
            select-on-focus
            @submit="renameFileForm.handleSubmit(props.file, $event ?? '')">
            <EditableArea as="span">
                <EditablePreview size="sm">
                    <span class="truncate">{{ props.file.name }}</span>
                </EditablePreview>

                <EditableInput size="sm" aria-label="File Name" @keydown.esc.stop />
            </EditableArea>
        </Editable>

        <span v-else class="block truncate">
            <slot>{{ props.file?.name ?? 'File Viewer' }}</slot>
        </span>
    </h2>
</template>

<style></style>
