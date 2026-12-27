<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { AudioLines, Film, X } from "@lucide/vue";
import { useDropzone } from "lib-strata/headless/dropzone/vue-adapter";
import { Button } from "lib-strata/ui/primitives/button";
import { Dropzone } from "lib-strata/ui/primitives/dropzone";
import { GridItemContent } from "lib-strata/ui/primitives/grid";
import { replaceVideoAudio } from "@services/mp4-conversion-service";
import { saveMediaFile, downloadErrorMessage } from "@services/media-download-service";

const sourceRoot = ref<HTMLElement | null>(null);
const videosRoot = ref<HTMLElement | null>(null);
const busy = ref(false);
const status = ref("");
const videoTypes = ".mp4 .mov .m4v .webm .mkv .avi .mpeg .mpg .ogv .3gp .ts .m2ts .wmv .flv".split(" ");
const audioTypes = ".mp3 .m4a .aac .wav .flac .ogg .oga .opus .aiff .aif .weba .wma .ac3".split(" ");

function useMediaZone(element: typeof sourceRoot, multiple: boolean) {
    return reactive(useDropzone({
        element,
        config: () => ({
            enabled: !busy.value,
            files: { accept: multiple ? videoTypes : videoTypes.concat(audioTypes), multiple: { enabled: multiple } },
            picker: { openOnClick: { enabled: false } },
            previews: { video: { enabled: true } },
            thumbnails: { video: { enabled: true }, audio: { enabled: !multiple } },
            events: {
                onError(error) { status.value = error.message; },
            },
        }),
    }));
}

const source = useMediaZone(sourceRoot, false);
const videos = useMediaZone(videosRoot, true);
const zones = [
    { title: "Audio source", element: sourceRoot, zone: source, icon: AudioLines, hint: "Drop audio or video", action: "Browse" },
    { title: "Target videos", element: videosRoot, zone: videos, icon: Film, hint: "Drop videos here", action: "Add videos" },
];
const collecting = computed(() => zones.some(({ zone }) => zone.state?.collecting));

function clear() {
    for (const { zone } of zones) zone.engine?.clearFiles();
    status.value = "";
}

async function copyAudio() {
    const input = source.state?.files[0]?.file;
    const targets = videos.state?.files;

    if (busy.value || collecting.value || !input || !targets?.length) return;

    busy.value = true;
    let saved = 0;

    try {
        for (const { file } of targets) {
            status.value = `Processing ${saved + 1} of ${targets.length} · ${file.name}`;
            const output = await replaceVideoAudio(file, input);
            const url = URL.createObjectURL(output);

            try {
                const name = file.name.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]/g, "_");
                await saveMediaFile(url, `${saved + 1}-${name}.mp4`);
                saved++;
            } finally {
                URL.revokeObjectURL(url);
            }
        }

        status.value = `Saved ${saved} of ${targets.length} to Downloads.`;
    } catch (error) {
        status.value = `${targets[saved].file.name} · ${downloadErrorMessage(error)} Saved ${saved} of ${targets.length}.`;
    } finally {
        busy.value = false;
    }
}
</script>

<template>
    <main class="mx-auto max-w-7xl space-y-6 p-5 text-foreground sm:p-10" @dragover.prevent @drop.prevent>
        <h1 class="text-2xl font-semibold">Audio to Video</h1>
        <p class="text-sm text-foreground-muted">Replace each video's audio locally. Shorter tracks end in silence. Longer tracks stop with the video.</p>
        <div class="grid gap-5 md:grid-cols-[1fr_2fr]">
            <section v-for="item in zones" :key="item.title" :ref="el => item.element.value = el as HTMLElement | null"
                class="relative min-w-0 rounded-xl border border-border bg-surface p-5">
                <div class="mb-5 flex items-center gap-2">
                    <component :is="item.icon" class="size-5" />
                    <h2 class="font-semibold">{{ item.title }}</h2>
                    <span class="text-sm text-foreground-muted">{{ item.zone.state?.count }}</span>
                    <Button v-if="item.zone === videos || !item.zone.state?.count" variant="secondary" size="sm" class="ml-auto"
                        :disabled="busy || collecting" @click="item.zone.openFilePicker">{{ item.action }}</Button>
                </div>
                <div v-if="!item.zone.state?.count" class="grid min-h-56 place-items-center rounded-lg border border-dashed border-border text-foreground-muted">
                    {{ item.hint }}
                </div>
                <div v-else class="grid gap-3" :class="item.zone === videos ? 'grid-cols-2 lg:grid-cols-3' : ''">
                    <div v-for="(entry, index) in item.zone.state.files" :key="index" class="min-w-0">
                        <GridItemContent :mime-type="entry.file.type" :thumbnail-url="entry.thumbnail" :animated-thumbnail-url="entry.videoPreview"
                            :alt="entry.file.name" class="rounded-md bg-surface-muted [&_video]:object-contain" />
                        <div class="flex items-center justify-between gap-2 py-1">
                            <span class="truncate text-sm" :title="entry.file.name">{{ entry.file.name }}</span>
                            <Button variant="ghost" size="sm" :disabled="busy" :aria-label="'Remove ' + entry.file.name"
                                @click="item.zone.engine?.removeFile(entry.file)"><X class="size-4" /></Button>
                        </div>
                    </div>
                </div>
                <Dropzone v-if="item.zone.state?.draggingOver" type="fullscreen" class="pointer-events-none" :label="item.hint" />
            </section>
        </div>
        <div class="flex flex-wrap items-center justify-end gap-3">
            <span role="status" class="mr-auto text-sm">{{ status }}</span>
            <Button variant="secondary" size="default" :disabled="busy || collecting" @click="clear">Clear</Button>
            <Button variant="primary" size="default" :loading="busy" :disabled="busy || collecting || !source.state?.count || !videos.state?.count" @click="copyAudio">Copy Audio</Button>
        </div>
    </main>
</template>

<style></style>
