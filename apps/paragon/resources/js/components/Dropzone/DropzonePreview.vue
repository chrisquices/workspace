<script setup lang="ts">
import {File as FileIcon, Image, Music, Video, X} from '@lucide/vue';
import {onBeforeUnmount, shallowRef, watch} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {Grid, GridItem, GridItemContent, GridItemLabel} from 'workspace-packages/ui/grid';
import {useDropzone} from '@/components/Dropzone/utils';

// region --- Dropzone Preview -------------------------------------------------------------------------------------------------------------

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
  if (!state.value.files.some(function (entry) {
 return entry.file === file; 
})) {
    return;
  }

  engine.value?.removeFile(file);
  reportError({
    id: 'preview-failed',
    message: `“${file.name}” could not be opened. Choose a supported, undamaged image.`,
    metadata: {files: [file]},
  });
}

watch([engine, function () {
 return state.value.files; 
}], function ([instance, files], [previousInstance]) {
  const previous = new Map(instance === previousInstance ? previews.value.map(function (preview) {
 return [preview.file, preview]; 
}) : []);
  previews.value = files.map(function (entry) {
 return entry.file; 
}).map(function (file) {
 return previous.get(file) ?? {id: nextId++, file: file, url: null}; 
});

  for (const preview of previews.value) {
    if (previous.has(preview.file) || !preview.file.type.startsWith('image/')) {
      continue;
    }

    instance?.createThumbnail(preview.file).then(function (url) {
      if (!previews.value.includes(preview)) return;

      previews.value = previews.value.map(function (item) {
 return item === preview ? {...item, url: url} : item; 
});
    }, function () {
      if (previews.value.includes(preview)) {
        previewFailed(preview.file);
      }
    });
  }
}, {immediate: true});

onBeforeUnmount(function () {
  previews.value = [];
});

// endregion
</script>

<template>

  <!-- Library files -->
  <Grid v-if="previews.length" data-slot="dropzone-preview" item-size="sm" gap="sm">
    <GridItem v-for="preview in previews" :key="preview.id">

      <!-- File preview -->
      <GridItemContent>
        <img v-if="preview.url" :src="preview.url" alt="" class="size-full object-cover" @error="previewFailed(preview.file)">
        <div v-else class="grid size-full place-items-center text-foreground-subtle">
          <component :is="fileIcon(preview.file)" class="size-7"/>
        </div>

        <!-- Remove selected file -->
        <Button type="button" variant="secondary" size="icon-sm" class="absolute top-2 right-2" :disabled="state.disabled" @click.stop="engine?.removeFile(preview.file)">
          <X/>
        </Button>
      </GridItemContent>

      <!-- File name -->
      <GridItemLabel :name="preview.file.name" truncate/>
    </GridItem>
  </Grid>
</template>
