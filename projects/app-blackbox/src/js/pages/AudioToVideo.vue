<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { AudioLines, Film } from "@lucide/vue";
import { useDropzone } from "lib-strata/headless/dropzone/vue-adapter";
import { Button } from "lib-strata/ui/primitives/button";
import { Dropzone } from "lib-strata/ui/primitives/dropzone";
import { useEventListener } from "@vueuse/core";
import { Grid, GridItem, GridItemContent, GridItemAction, GridItemActionRemove, GridItemLabel } from "lib-strata/ui/primitives/grid";
import { replaceVideoAudio } from "@services/mp4-conversion-service";
import { saveMediaFile, downloadErrorMessage } from "@services/media-download-service";

const root = ref<HTMLElement | null>(null);
const sourceRoot = ref<HTMLElement | null>(null);
const videosRoot = ref<HTMLElement | null>(null);
const media = reactive({
    bind(element: typeof sourceRoot, node: unknown) {
        element.value = node instanceof HTMLElement ? node : null;
    },

    preview: {
        autoplay: true,
        muted: true,
        loop: true,
        playsinline: true,
    },

    videoTypes: ".mp4 .mov .m4v .webm .mkv .avi .mpeg .mpg .ogv .3gp .ts .m2ts .wmv .flv".split(" "),
    audioTypes: ".mp3 .m4a .aac .wav .flac .ogg .oga .opus .aiff .aif .weba .wma .ac3".split(" "),

    create(element: typeof sourceRoot, multiple: boolean) {
        return useDropzone({
            element: element,

            config() {
                return {
                    enabled: !conversion.busy,
                    files: {
                        accept: multiple ? media.videoTypes : media.videoTypes.concat(media.audioTypes),
                        multiple: {
                            enabled: multiple,
                        },
                    },
                    picker: {
                        openOnClick: {
                            enabled: false,
                        },
                    },
                    previews: {
                        video: {
                            enabled: true,
                        },
                    },
                    thumbnails: {
                        video: {
                            enabled: true,
                        },
                        audio: {
                            enabled: !multiple,
                        },
                    },
                    events: {
                        onError(error) { conversion.status = error.message; },
                    },
                };
            },
        });
    },
});

const conversion = reactive({
    busy: false,
    status: "",

    clear() {
        for (const { zone } of zones.value) zone.engine?.clearFiles();

        conversion.status = "";
    },

    async copyAudio() {
        const input = source.state?.files[0]?.file;
        const targets = videos.state?.files;

        if (conversion.busy || collecting.value || !input || !targets?.length) {
            return;
        }

        conversion.busy = true;
        let saved = 0;

        try {
            for (const { file } of targets) {
                conversion.status = `Processing ${saved + 1} of ${targets.length} · ${file.name}`;
                const output = await replaceVideoAudio(file, input);
                const url = URL.createObjectURL(output);

                try {
                    const name = file.name
                        .replace(/\.[^.]+$/, "")
                        .replace(/[\\/:*?"<>|]/g, "_");

                    await saveMediaFile(url, `${saved + 1}-${name}.mp4`);

                    saved++;
                } finally {
                    URL.revokeObjectURL(url);
                }
            }

            conversion.status = `Saved ${saved} of ${targets.length} to Downloads.`;
        } catch (error) {
            conversion.status = `${targets[saved].file.name} · ${downloadErrorMessage(error)} Saved ${saved} of ${targets.length}.`;
        } finally {
            conversion.busy = false;
        }
    },
});

const source = reactive(media.create(sourceRoot, false));

const videos = reactive(media.create(videosRoot, true));

const zones = computed(() => [
    {
        title: "Audio source",
        element: sourceRoot,
        zone: source,
        icon: AudioLines,
        hint: "Drop audio or video",
        action: "Browse",
    },
    {
        title: "Target videos",
        element: videosRoot,
        zone: videos,
        icon: Film,
        hint: "Drop videos here",
        action: "Add videos",
    },
]);
const collecting = computed(() => zones.value.some(function ({ zone }) { return (zone.state?.collecting); }));

useEventListener(root, ["dragover", "drop"], function (event) { event.preventDefault(); });
</script>

<template>
    <main ref="root" class="mx-auto max-w-7xl space-y-6 p-5 text-foreground sm:p-10">
        <h1 class="text-2xl font-semibold">Audio to Video</h1>
        <p class="text-sm text-foreground-muted">Replace each video's audio locally. Shorter tracks end in silence. Longer tracks stop with the video.</p>
        <div class="grid gap-5 md:grid-cols-[1fr_2fr]">
            <section v-for="item in zones" :ref="el => media.bind(item.element, el)" :key="item.title"
                     class="relative min-w-0 rounded-xl border border-border bg-surface p-5">
                <div class="mb-5 flex items-center gap-2">
                    <component :is="item.icon" class="size-5" />
                    <h2 class="font-semibold">{{ item.title }}</h2>
                    <span class="text-sm text-foreground-muted">{{ item.zone.state?.count }}</span>

                    <!-- Choose Files -->
                    <Button v-if="item.zone === videos || !item.zone.state?.count" type="button" variant="secondary" size="sm" class="ml-auto" :disabled="conversion.busy || collecting" @click.passive="item.zone.openFilePicker">
                        <span class="sr-only">Choose Files</span>
                        <span>{{ item.action }}</span>
                    </Button>
                </div>

                <div v-if="!item.zone.state?.count" class="grid min-h-56 place-items-center rounded-lg border border-dashed border-border text-foreground-muted">
                    {{ item.hint }}
                </div>

                <!-- Selected Media -->
                <Grid v-else item-size="12rem" :class="item.zone === videos ? 'grid-cols-2! lg:grid-cols-3!' : 'grid-cols-1!'">
                    <GridItem v-for="(entry, index) in item.zone.state.files" :key="index">

                        <!-- Media Preview -->
                        <GridItemContent class="rounded-md bg-surface-muted">
                            <AudioLines v-if="entry.file.type.startsWith('audio/')" class="size-6" />
                            <video v-else-if="entry.videoPreview" :src="entry.videoPreview" :poster="entry.thumbnail ?? undefined" class="size-full object-contain" v-bind="media.preview" />
                            <img v-else-if="entry.thumbnail" :src="entry.thumbnail" :alt="entry.file.name" class="size-full object-cover">
                            <Film v-else class="size-6" />
                        </GridItemContent>

                        <!-- File Name -->
                        <GridItemLabel :title="entry.file.name">{{ entry.file.name }}</GridItemLabel>

                        <!-- Remove File -->
                        <GridItemAction>
                            <GridItemActionRemove :disabled="conversion.busy" :aria-label="'Remove ' + entry.file.name" @click.stop="item.zone.engine?.removeFile(entry.file)" />
                        </GridItemAction>
                    </GridItem>
                </Grid>

                <Dropzone v-if="item.zone.state?.draggingOver" type="fullscreen" class="pointer-events-none" :label="item.hint" />
            </section>
        </div>

        <div class="flex flex-wrap items-center justify-end gap-3">
            <span class="mr-auto text-sm" role="status">{{ conversion.status }}</span>

            <!-- Clear -->
            <Button type="button" variant="secondary" size="default" :disabled="conversion.busy || collecting" @click.passive="conversion.clear">
                <span>Clear</span>
            </Button>

            <!-- Copy Audio -->
            <Button type="button" variant="primary" size="default" :loading="conversion.busy" :disabled="conversion.busy || collecting || !source.state?.count || !videos.state?.count" @click.passive="conversion.copyAudio">
                <span>Copy Audio</span>
            </Button>
        </div>
    </main>
</template>

<style></style>
