<script setup lang="ts">
import { onMounted, onUnmounted, reactive } from "vue";
import { CircleAlert, Play, Trash2 } from "@lucide/vue";
import { Button } from "lib-strata/ui/primitives/button";
import { Grid, GridItem, GridItemContent } from "lib-strata/ui/primitives/grid";
import { getReferenceOriginal, getVideo } from "@repositories/comfyui-repository";
import { saveMediaFile } from "@services/media-download-service";
import { useDownloadAction } from "@composables/useDownloadAction";
import DownloadErrorTooltip from "@components/media/DownloadErrorTooltip.vue";
import type { HistoryRun, Reference } from "@js/types/comfyui";

const props = defineProps<{
    run: HistoryRun
    selected: boolean
    showReferences: boolean
}>();

const emit = defineEmits<{ play: [id: string], delete: [id: string] }>();

const thumbnail = reactive({
    fallback: "",
    mounted: true,
});

const referenceDownload = reactive(useDownloadAction<number>());

const references = reactive({
    download(reference: Reference, index: number) {
        return referenceDownload.run(
            index,
            async function () {
                const url = await getReferenceOriginal(props.run.id, index);

                if (!url) {
                    throw new Error("This reference file is no longer available.");
                }

                await saveMediaFile(url, reference.name);
            },
        );
    },
});

onMounted(async function () {
    if (props.run.thumbnail) return;

    const blob = await getVideo(props.run.id);

    if (thumbnail.mounted && blob) {
        thumbnail.fallback = URL.createObjectURL(blob);
    }
});
onUnmounted(function () {
    thumbnail.mounted = false;

    if (thumbnail.fallback) {
        URL.revokeObjectURL(thumbnail.fallback);
    }
});
</script>

<template>
    <GridItem as="article" class="self-start overflow-visible">

        <!-- Generation Preview and Reference Files -->
        <GridItemContent class="grid aspect-auto content-start gap-2 overflow-visible">
            <div class="relative">

                <!-- Play Video -->
                <Button type="button" variant="ghost" size="default" class="relative block aspect-square h-auto w-full overflow-hidden rounded-lg border-0 bg-black p-0 text-left" :class="{ 'ring-2 ring-accent/30': selected }" :aria-label="'Play ' + (run.prompt || 'MiniMax H3 video') + ' from ' + new Date(run.created).toLocaleString()" @click.stop="emit('play', run.id)">
                    <span class="sr-only">Play Video</span>
                    <img v-if="run.thumbnail" :src="run.thumbnail" alt="" class="size-full object-contain" loading="lazy">
                    <video v-else-if="thumbnail.fallback" :src="thumbnail.fallback" preload="auto" muted playsinline class="size-full object-contain" />
                    <span class="absolute right-2 top-2 flex items-center gap-1 rounded bg-black/75 px-2 py-1 text-xs text-white">
                        <Play class="size-3" />
                        {{ run.duration }}s
                    </span>
                    <span class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-overlay/90 via-overlay/50 to-transparent px-3 pb-2 pt-10 text-xs text-white">
                        <span class="block truncate font-semibold">{{ run.prompt || 'MiniMax H3' }}</span>
                        <span class="mt-1 block">{{ new Date(run.created).toLocaleString() }} · {{ run.quality }} MP</span>
                    </span>
                </Button>

                <!-- Delete Generation -->
                <Button type="button" variant="destructive" size="icon-sm" class="absolute left-2 top-2" title="Delete Locally and from Comfy Cloud" aria-label="Delete This Generation Locally and from Comfy Cloud" @click.stop="emit('delete', run.id)">
                    <Trash2 />
                    <span class="sr-only">Delete Generation</span>
                </Button>
            </div>

            <!-- Reference Files -->
            <Grid v-if="showReferences && run.references?.length" item-size="3rem" gap="sm" class="flex overflow-x-auto pb-1" role="group" aria-label="Reference files in timeline order">
                <GridItem v-for="(reference, index) in run.references" :key="index" class="size-12 shrink-0 rounded-md" interactive :loading="referenceDownload.pending.has(index)" :title="referenceDownload.errors.has(index) ? '' : reference.name" :aria-label="'Download reference ' + (index + 1) + ': ' + reference.name" @click.stop="references.download(reference, index)">

                    <!-- Reference Thumbnail -->
                    <GridItemContent aspect="square" class="bg-black">
                        <DownloadErrorTooltip
                            ref="downloadErrorTooltip"
                            :key="'download-error-tooltip-' + index"
                            :message="referenceDownload.errors.get(index)">
                            <span class="block size-full">
                                <img :src="reference.thumbnail" :alt="reference.name" class="size-full object-contain" loading="lazy">
                                <CircleAlert v-if="referenceDownload.errors.has(index)" class="absolute right-1 top-1 size-4 rounded-full bg-destructive text-white" aria-hidden="true" />
                            </span>
                        </DownloadErrorTooltip>
                    </GridItemContent>
                </GridItem>
            </Grid>

            <span class="sr-only" role="status">{{ [...referenceDownload.errors.values()].join(' ') }}</span>
        </GridItemContent>
    </GridItem>
</template>

<style></style>
