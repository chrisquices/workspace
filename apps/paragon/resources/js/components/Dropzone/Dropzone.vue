<script setup lang="ts">
import {CloudUpload, Plus} from '@lucide/vue';
import {onBeforeUnmount, onMounted, ref} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {FieldError} from 'workspace-packages/ui/field';
import DropzonePreview from '@/components/Dropzone/DropzonePreview.vue';
import {useDropzone} from '@/components/Dropzone/utils';
import type {DropzoneProps} from '@/components/Dropzone/types';

const props = defineProps<DropzoneProps>();
const {target, state, error, multiple, openFilePicker} = useDropzone();
const element = ref<HTMLElement | null>(null);

onMounted(() => {
  target.value = element.value;
});

onBeforeUnmount(() => {
  if (target.value === element.value) target.value = null;
});
</script>

<template>
  <div ref="element" data-slot="dropzone" class="space-y-4 p-4">

    <!-- Local file dropzone -->
    <div
      :class="[
          'flex flex-col h-full items-center py-12 justify-center rounded-lg border-2 border-dashed border-accent/5 bg-accent/15 px-5 text-center transition-colors backdrop-blur-2xl',
          {'border-primary bg-primary/5': state.draggingOver},
      ]">
      <CloudUpload class="mb-4 size-8 text-foreground-muted"/>
      <p class="text-sm font-medium">{{ state.draggingOver ? 'Drop your files here' : props.title ?? 'Drag files here' }}</p>
      <p class="mt-2 max-w-xs text-xs text-foreground-muted">{{ props.description ?? (multiple ? 'Choose one or more files.' : 'Choose a file.') }}</p>

<!--      &lt;!&ndash; Choose files &ndash;&gt;-->

<!--      <Button type="button" variant="outline" class="mt-5" :disabled="state.disabled" @click.stop="openFilePicker()">-->

<!--        <Plus aria-hidden="true"/>-->

<!--        {{ state.count && multiple ? 'Add more files' : 'Choose files' }}-->

<!--      </Button>-->
    </div>

    <FieldError v-if="error" :errors="[error.message]"/>

    <!-- Selected local files -->
    <DropzonePreview/>
  </div>
</template>
