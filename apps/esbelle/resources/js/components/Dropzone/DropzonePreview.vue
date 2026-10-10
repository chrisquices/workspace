<script setup lang="ts">
import {File as FileIcon, Image, Music, Video, X} from '@lucide/vue';
import {onBeforeUnmount, shallowRef, watch} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {Grid, GridItem, GridItemContent, GridItemLabel} from 'workspace-packages/ui/grid';
import {useDropzone} from './utils';

type Preview = {id: number; file: File; url: string | null};

const {engine, state, reportError} = useDropzone();
const previews = shallowRef<Preview[]>([]);
let nextId = 0;

function fileIcon(file: File) {
  if (file.type.startsWith('image/')) return Image;
  if (file.type.startsWith('video/')) return Video;
  if (file.type.startsWith('audio/')) return Music;

  return FileIcon;
}

function previewFailed(file: File): void {
  if (!state.value.files.some(entry => entry.file === file)) return;

  engine.value?.removeFile(file);
  reportError({
    id: 'preview-failed',
    message: `“${file.name}” could not be opened. Choose a supported, undamaged image.`,
    metadata: {files: [file]},
  });
}

watch([engine, () => state.value.files], ([instance, files], [previousInstance]) => {
  const previous = new Map(instance === previousInstance ? previews.value.map(preview => [preview.file, preview]) : []);
  previews.value = files.map(entry => entry.file).map(file => previous.get(file) ?? {id: nextId++, file, url: null});

  for (const preview of previews.value) {
    if (previous.has(preview.file) || !preview.file.type.startsWith('image/')) continue;

    instance?.createThumbnail(preview.file).then(url => {
      if (!previews.value.includes(preview)) return;

      previews.value = previews.value.map(item => item === preview ? {...item, url} : item);
    }, () => {
      if (previews.value.includes(preview)) previewFailed(preview.file);
    });
  }
}, {immediate: true});

onBeforeUnmount(() => {
  previews.value = [];
});
</script>

<template>
  <Grid v-if="previews.length" data-slot="dropzone-preview" item-size="sm" gap="sm" aria-label="Selected files">
    <GridItem v-for="preview in previews" :key="preview.id">
      <GridItemContent>
        <img v-if="preview.url" :src="preview.url" alt="" class="size-full object-cover" @error="previewFailed(preview.file)">
        <div v-else class="grid size-full place-items-center text-foreground-subtle">
          <component :is="fileIcon(preview.file)" class="size-7" aria-hidden="true"/>
        </div>

        <!-- Remove selected file -->
        <Button type="button" variant="secondary" size="icon-sm" class="absolute top-2 right-2" :disabled="state.disabled" :aria-label="`Remove ${preview.file.name}`" @click.stop="engine?.removeFile(preview.file)">
          <X aria-hidden="true"/>
        </Button>
      </GridItemContent>
      <GridItemLabel :name="preview.file.name" truncate/>
    </GridItem>
  </Grid>
</template>
