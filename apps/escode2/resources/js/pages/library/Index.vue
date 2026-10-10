<script setup lang="ts">
import {usePage} from "@inertiajs/vue3";
import {Sparkles, Upload, Download, RotateCcw, ScanLine} from "@lucide/vue";
import {nextTick, onMounted, onUnmounted, ref, shallowRef} from "vue";
import {toast} from "vue-sonner";
import {Grid, GridItem, GridItemContent, GridItemAction, GridItemActionRemove} from "workspace-packages/ui/grid";
import {Sidebar, SidebarContent, SidebarFooter, SidebarHeader} from "workspace-packages/ui/sidebar";
import {Button} from "workspace-packages/ui/button";
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from "workspace-packages/ui/select";
import {useInertiaPlus} from "workspace-packages/inertia-plus";
import {createDropzone} from "workspace-packages/ui-interactions/dropzone";
import type {DropzoneEngine, DropzoneState} from "workspace-packages/ui-interactions/dropzone";
import GenerationStatus from "@/pages/library/partials/GenerationStatus.vue";
import GenerationSettings from "@/pages/library/partials/GenerationSettings.vue";

const page = usePage();
const samples = Array.from({length: 6}, function (_, index) {
  return {
    id: index,
    image: `https://picsum.photos/seed/library-${index}/900/1600`,
    thumbnail: `https://picsum.photos/seed/library-${index}/160/160`,
  };
});
const selectedImage = ref(samples[0]!);
const imageCount = ref("1");
const downloading = ref(false);
const downloadError = ref("");

async function downloadImage(): Promise<void> {
  if (downloading.value) return;
  const image = selectedImage.value;
  downloading.value = true;
  downloadError.value = "";

  try {
    const response = await fetch(image.image);
    if (!response.ok) throw new Error("Download failed");
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = `image-${image.id + 1}.jpg`;
    link.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  } catch {
    downloadError.value = "Unable to download this image. Please try again.";
  } finally {
    downloading.value = false;
  }
}

function selectImage(image: typeof samples[number]): void {
  selectedImage.value = image;
}

const generationElement = ref<HTMLElement | null>(null);
const dropzone = useInertiaPlus({
  engine: shallowRef<DropzoneEngine>(),
  state: shallowRef<DropzoneState>(),

  initialize() {
    const element = generationElement.value;
    if (!element) return;

    const config = page.props.config.agent.composer.attachmentsAllowedExtensions;

    dropzone.engine = createDropzone(element, {
      accept: ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"],
      exclude: undefined,
      minSize: undefined,
      maxSize: config.maxSize,
      maxFiles: config.maxFiles,
      maxTotalSize: config.maxTotalSize ?? undefined,
      multiple: config.multiple,
      openOnClick: false,
      disabled: false,
      dedupe: true,
      videoPreview: true,
      generateImageThumbnail: true,
      generateVideoThumbnail: true,
      generateAudioThumbnail: true,
      onChange(state) {
        dropzone.state = state;
      },
      onError(error) {
        toast.error(error.message);
      },
    });
    dropzone.state = dropzone.engine.getState();
  },
});

onMounted(async function () {
  await nextTick();
  dropzone.initialize();
});

onUnmounted(function () {
  dropzone.engine?.destroy();
  dropzone.engine = undefined;
});
</script>

<template>
  <div class="flex h-full min-h-0 min-w-0 overflow-x-auto rounded-2xl border border-border bg-surface noise-texture shadow-surface">

    <div ref="generationElement" class="relative flex min-h-0 shrink-0">
    <Sidebar side="right" collapsible="none" class="border-r">
      <SidebarHeader class="border-b border-border p-4">
        <h2 class="text-sm ">Generation</h2>
      </SidebarHeader>
      <SidebarContent class="p-5">
        <GenerationSettings/>
        <section class="mt-5 flex flex-col gap-3" aria-label="Reference images">
          <Button type="button" variant="secondary" class="w-full" @click="dropzone.engine?.openFilePicker()"><Upload />Add reference images</Button>
          <Grid v-if="dropzone.state?.count" class="grid-cols-3!" gap="sm">
            <GridItem v-for="entry in dropzone.state.files" :key="`${entry.file.name}:${entry.file.size}:${entry.file.lastModified}`">
              <GridItemContent aspect="square" :mime-type="entry.file.type" :thumbnail-url="entry.thumbnail" :alt="entry.file.name" />
              <GridItemAction><GridItemActionRemove @click="dropzone.engine?.removeFile(entry.file)" /></GridItemAction>
            </GridItem>
          </Grid>
        </section>
      </SidebarContent>
      <SidebarFooter class="border-t border-border p-4">
        <GenerationStatus status="unavailable" />
        <div class="flex items-center justify-between">
        <Select v-model="imageCount">
          <SelectTrigger aria-label="Number of images" class="w-16">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="count in 4" :key="count" :value="String(count)">{{ count }}</SelectItem>
          </SelectContent>
        </Select>
        <Button type="button" variant="primary" disabled><Sparkles />Generate</Button>
        </div>
      </SidebarFooter>
    </Sidebar>
    <div v-if="dropzone.state?.draggingOver" class="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-primary bg-surface/95 text-sm">
      <Upload class="size-8" />Drop reference images
    </div>
    </div>

    <main class="flex min-h-0 min-w-40 flex-1 flex-col">

      <div class="flex min-h-header-height shrink-0 flex-wrap items-center justify-end gap-2 border-b border-border px-3 py-2">
        <Button type="button" variant="ghost" size="sm" :disabled="downloading" @click="downloadImage"><Download />{{ downloading ? 'Downloading…' : 'Download' }}</Button>
        <Button type="button" variant="ghost" size="sm" disabled title="Connect a generation service to regenerate"><RotateCcw />Regenerate</Button>
        <Button type="button" variant="ghost" size="sm" disabled title="Connect a generation service to upscale"><ScanLine />Upscale</Button>
      </div>
      <p v-if="downloadError" role="alert" class="px-4 py-2 text-sm text-destructive">{{ downloadError }}</p>

      <div class="flex min-h-0 min-w-0 flex-1 items-center justify-center [container-type:size] p-4">
        <div class="relative aspect-[9/16] w-[min(100cqw,calc(100cqh*9/16))] overflow-hidden rounded-xl">
          <img :key="selectedImage.id" :src="selectedImage.image" alt="Selected sample image" class="absolute inset-0 h-full w-full object-cover"/>
        </div>
      </div>
    </main>

    <Sidebar side="left" collapsible="none" class=" border-l">
      <SidebarHeader class="border-b border-border p-4">
        <h2 class="text-sm ">History</h2>
      </SidebarHeader>
      <SidebarContent class="p-2">
        <Grid gap="sm" class="grid-cols-2!">
          <GridItem v-for="image in samples" :key="image.id" interactive :selected="selectedImage.id === image.id" :title="`Preview sample ${image.id + 1}`" @click="selectImage(image)">
            <GridItemContent aspect="square" mime-type="image/jpeg" :thumbnail-url="image.thumbnail" :alt="`Sample ${image.id + 1}`"/>
          </GridItem>
        </Grid>
      </SidebarContent>
    </Sidebar>


  </div>
</template>
