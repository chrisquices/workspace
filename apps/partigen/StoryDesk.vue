<script setup lang="ts">
import {computed, onBeforeUnmount, ref, shallowRef} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {Caption} from 'workspace-packages/ui/caption';
import {Input} from 'workspace-packages/ui/input';
import {Textarea} from 'workspace-packages/ui/textarea';
import type {PaintPlan, PaintResolution, PartigenError, PartigenRaster} from 'workspace-packages/ui-engines/partigen';
import {getPaintFilm} from '#partigen/film';
import {getShotDuration, parseStory, type StoryShot} from 'workspace-packages/ui-engines/partigen/story';
import {openStoryPlayer, type StoryPlayer} from '#partigen/story-player';
import {getPortraitStudy} from '#partigen/study';
import {parsePaintPlan} from 'workspace-packages/ui-engines/partigen/paint-plan';
import silver from '#partigen/paintings/silver-in-ochre.json';
import {getStoryFile} from '#partigen/story-file';
import {useStory} from '#partigen/use-story';
import DraggableCard from '#partigen/DraggableCard.vue';
import StoryMonitor from '#partigen/StoryMonitor.vue';

const props = defineProps<{open: boolean; resolution: PaintResolution; available: boolean;
    getSource: () => {plan: PaintPlan; reference?: PartigenRaster; elapsedMs: number} | null; reportError: (value: PartigenError) => void}>();
const emit = defineEmits<{load: [shot: StoryShot, reference?: PartigenRaster]; preview: [active: boolean]}>();
const {story, references, selected, ready, saving, canUndo, canRedo, restore, error: storageError, addShot, setShot, moveShot, removeShot, openFile, update} = useStory();
const shot = computed(function () {return story.value.shots.find(function (value) {return value.id === selected.value;});});
const duration = computed(function () {return story.value.shots.reduce(function (sum, item) {return sum + getShotDuration(item);}, 0);});
const monitor = shallowRef<StoryPlayer | null>(null);
const progress = ref<number | null>(null);
const message = ref('');
const directions = ref('');
const busy = ref(false);
const outputs = ref<Record<string, {url: string; name: string}>>({});
let exporting: AbortController | null = null;
let previewJob: AbortController | null = null;
let alive = true;

function report(cause: unknown): void {
    message.value = cause instanceof Error ? cause.message : 'The story could not be updated.';
}

function capture(mode: 'full' | 'still' | 'replace'): void {
    try {
        const source = props.getSource();
        if (!source) return;
        addShot(source.plan, source.reference, mode === 'still' ? source.elapsedMs : undefined, mode === 'replace');
        message.value = '';
    } catch (cause) {report(cause);}
}

const cameraEnd = ref<'from' | 'to'>('to');
const cameraPoint = computed(function () {return shot.value?.camera?.[cameraEnd.value] ?? {x: 50, y: 50, zoom: 1};});

function setCamera(field: 'x' | 'y' | 'zoom', event: Event): void {
    if (!shot.value) return;
    const input = event.target as HTMLInputElement;
    const home = {x: 50, y: 50, zoom: 1};
    const camera = shot.value.camera ?? {from: home, to: home};
    try {
        const point = {...camera[cameraEnd.value], [field]: input.valueAsNumber};
        setShot({...shot.value, camera: {...camera, [cameraEnd.value]: point}});
        message.value = '';
    } catch (cause) {
        input.value = String(camera[cameraEnd.value][field]);
        report(cause);
    }
}

function setTime(field: 'startMs' | 'endMs' | 'holdMs' | 'liftMs', event: Event): void {
    if (!shot.value) return;
    const input = event.target as HTMLInputElement;
    try {
        const number = input.valueAsNumber;
        setShot({...shot.value, [field]: Math.round(number * 1000)});
        message.value = '';
    } catch (cause) {
        input.value = String(shot.value[field] / 1000);
        report(cause);
    }
}

function setTitle(event: Event): void {
    const input = event.target as HTMLInputElement;
    try {
        update({...story.value, title: input.value});
        message.value = '';
    } catch (cause) {
        input.value = story.value.title;
        report(cause);
    }
}

function loadDirections(): void {
    directions.value = JSON.stringify(story.value, null, 2);
}

function applyDirections(): void {
    try {
        const next = parseStory(JSON.parse(directions.value));
        update(next, references.value);

        if (!next.shots.some(function (item) {return item.id === selected.value;})) {
            selected.value = next.shots[0]?.id ?? '';
        }

        message.value = '';
    } catch (cause) {report(cause);}
}

async function copyDirections(): Promise<void> {
    if (!directions.value) loadDirections();
    try {
        await navigator.clipboard.writeText(directions.value);
        message.value = 'Story directions copied.';
    } catch {
        message.value = 'Select and copy the directions in the editor.';
    }
}

function setShotLabel(event: Event): void {
    if (!shot.value) return;
    const input = event.target as HTMLInputElement;
    try {
        setShot({...shot.value, label: input.value});
        message.value = '';
    } catch (cause) {
        input.value = shot.value.label ?? shot.value.plan.title;
        report(cause);
    }
}

function openStudy(): void {
    if (busy.value || !ready.value || story.value.shots.length) {
        return;
    }

    busy.value = true;
    try {
        const study = getPortraitStudy(parsePaintPlan(silver));
        update(study, new Map());
        selected.value = study.shots[0].id;
        message.value = '';
    } catch (cause) {report(cause);} finally {busy.value = false;}
}

function openShot(): void {
    if (shot.value) {
        emit('load', shot.value, references.value.get(shot.value.referenceId ?? ''));
    }
}

async function preview(): Promise<void> {
    if (busy.value) return;
    busy.value = true;
    const job = new AbortController();
    previewJob = job;
    message.value = 'Preparing preview…';
    try {
        const player = await openStoryPlayer(story.value, references.value, props.resolution, job.signal);

        if (!alive || job.signal.aborted) {
            player.close();
            return;
        }

        monitor.value = player;
        emit('preview', true);
        message.value = '';
    } catch (cause) {
        if (alive && !job.signal.aborted) report(cause);
    } finally {
        busy.value = false;
    }
}

function closePreview(reason?: string): void {
    previewJob?.abort();
    previewJob = null;
    monitor.value?.close();
    monitor.value = null;
    emit('preview', false);
    if (reason) message.value = reason;
}

function setDownload(kind: 'film' | 'file', blob: Blob, filename: string): void {
    const old = outputs.value[kind];
    if (old) URL.revokeObjectURL(old.url);
    outputs.value[kind] = {url: URL.createObjectURL(blob), name: filename};
}

async function saveFile(film: boolean): Promise<void> {
    if (busy.value) return;
    busy.value = true;
    const job = new AbortController();
    exporting = job;
    let clip: StoryPlayer | null = null;
    message.value = '';
    try {
        const title = story.value.title.replace(/[^\p{L}\p{N}._-]+/gu, '-') || 'Partigen';

        if (film) {
            progress.value = 0;
            clip = await openStoryPlayer(story.value, references.value, props.resolution, job.signal);
            const blob = await getPaintFilm(clip, 0, clip.durationMs, job.signal, function (fraction) {
                if (alive) progress.value = Math.round(fraction * 100);
            });

            if (alive && !job.signal.aborted) {
                setDownload('film', blob, title + '.webm');
            }
        } else {
            const blob = await getStoryFile(story.value, references.value);

            if (alive && !job.signal.aborted) {
                setDownload('file', blob, title + '.partigen');
            }
        }
    } catch (cause) {
        if (alive && !job.signal.aborted) report(cause);
    } finally {
        busy.value = false;
        clip?.close();
        exporting = null;
        progress.value = null;
    }
}

async function importStory(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || busy.value) return;
    busy.value = true;
    message.value = '';
    try {
        await openFile(file);
    } catch (cause) {report(cause);} finally {busy.value = false;}
}

onBeforeUnmount(function () {
    alive = false;
    exporting?.abort();
    previewJob?.abort();
    monitor.value?.close();
    for (const result of Object.values(outputs.value)) URL.revokeObjectURL(result.url);
});
</script>

<template>
    <div v-if="open" class="pointer-events-none absolute inset-0 z-20">
        <DraggableCard title="Storyboard" :slot-index="0" active :report-error="reportError">
            <div class="grid gap-3">
                <p v-if="storageError" role="status" class="text-xs">{{ storageError }}</p>

                <!-- Story title -->
                <Input
                    id="story-title"
                    type="text"
                    :model-value="story.title"
                    :maxlength="96"
                    :disabled="!ready"
                    aria-label="Story title"
                    @change="setTitle" />
                <div class="flex items-baseline justify-between">

                    <!-- Shots -->
                    <Caption>Shots</Caption>
                    <span class="text-xs text-foreground-muted">{{ (duration / 1000).toFixed(1) }} s{{ saving ? ' · Saving…' : '' }}</span>
                </div>
                <div v-if="canUndo || canRedo" class="grid grid-cols-2 gap-1">

                    <!-- Undo -->
                    <Button type="button" size="sm" variant="secondary" :disabled="!canUndo || busy" @click="restore(true)">
                        Undo
                    </Button>

                    <!-- Redo -->
                    <Button type="button" size="sm" variant="secondary" :disabled="!canRedo || busy" @click="restore(false)">
                        Redo
                    </Button>
                </div>
                <div v-if="story.shots.length" class="grid gap-1">

                    <!-- Shot -->
                    <Button v-for="(item, index) in story.shots" :key="item.id" type="button" size="sm" :variant="item.id === selected ? 'primary' : 'secondary'" :aria-pressed="item.id === selected" class="justify-start" @click="selected = item.id">
                        <span class="truncate">{{ index + 1 }}. {{ item.label ?? item.plan.title }}</span>
                    </Button>
                </div>

                <div class="grid grid-cols-2 gap-1">

                    <!-- Add painting -->
                    <Button type="button" size="sm" variant="secondary" :disabled="!ready || !available || busy" @click="capture('full')">
                        Add painting
                    </Button>

                    <!-- Add still -->
                    <Button type="button" size="sm" variant="secondary" :disabled="!ready || !available || busy" @click="capture('still')">
                        Add still
                    </Button>
                </div>

                <!-- Open 2B study -->
                <Button v-if="!story.shots.length" type="button" size="sm" variant="secondary" :disabled="!ready || busy" @click="openStudy">
                    Open 2B study
                </Button>
                <template v-if="shot">

                    <!-- Shot name -->
                    <Input
                        id="story-shot-name"
                        type="text"
                        :model-value="shot.label ?? shot.plan.title"
                        :maxlength="96"
                        aria-label="Shot name"
                        @change="setShotLabel" />
                    <div class="grid grid-cols-3 gap-1">

                        <!-- Open shot -->
                        <Button type="button" size="sm" variant="secondary" @click="openShot">
                            Open shot
                        </Button>

                        <!-- Earlier -->
                        <Button type="button" size="sm" variant="secondary" :disabled="selected === story.shots[0].id" @click="moveShot(-1)">
                            Earlier
                        </Button>

                        <!-- Later -->
                        <Button type="button" size="sm" variant="secondary" :disabled="selected === story.shots[story.shots.length - 1].id" @click="moveShot(1)">
                            Later
                        </Button>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        <div v-for="field in (['startMs', 'endMs', 'holdMs', 'liftMs'] as const)" :key="field" class="grid gap-1">
                            <p class="text-xs">{{ {startMs: 'Start', endMs: 'End', holdMs: 'Hold', liftMs: 'Transition'}[field] }} (s)</p>

                            <!-- Shot timing -->
                            <Input
                                :id="'shot-' + field"
                                type="number"
                                :model-value="shot[field] / 1000"
                                :min="0"
                                :step="0.1"
                                :aria-label="field + ' in seconds'"
                                @change="setTime(field, $event)" />
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-1">

                        <!-- Lift to paper -->
                        <Button type="button" size="sm" :variant="shot.transition !== 'morph' ? 'primary' : 'secondary'" @click="setShot({...shot, transition: 'lift'})">
                            Lift to paper
                        </Button>

                        <!-- Sand morph -->
                        <Button type="button" size="sm" :variant="shot.transition === 'morph' ? 'primary' : 'secondary'" :disabled="shot.id === story.shots[story.shots.length - 1].id" @click="setShot({...shot, transition: 'morph', liftMs: shot.liftMs || 2000})">
                            Sand morph
                        </Button>
                    </div>
                    <p v-if="shot.transition === 'morph'" class="text-xs text-foreground-muted">Grains travel into the next shot’s starting frame.</p>
                    <details>
                        <summary class="cursor-pointer text-sm">Camera</summary>
                        <div class="grid gap-2 pt-2">
                            <div class="grid grid-cols-2 gap-1">

                                <!-- Camera endpoint -->
                                <Button v-for="end in (['from', 'to'] as const)" :key="end" type="button" size="sm" :variant="cameraEnd === end ? 'primary' : 'secondary'" @click="cameraEnd = end">
                                    {{ end === 'from' ? 'Start view' : 'End view' }}
                                </Button>
                            </div>
                            <div class="grid grid-cols-3 gap-1">
                                <div v-for="field in (['x', 'y', 'zoom'] as const)" :key="field">
                                    <p class="text-xs">{{ {x: 'Focus X (%)', y: 'Focus Y (%)', zoom: 'Zoom (×)'}[field] }}</p>

                                    <!-- Camera value -->
                                    <Input
                                        :id="'story-camera-' + field"
                                        type="number"
                                        :model-value="cameraPoint[field]"
                                        :min="field === 'zoom' ? 1 : 0"
                                        :max="field === 'zoom' ? 4 : 100"
                                        :step="field === 'zoom' ? 0.1 : 1"
                                        :aria-label="'Camera ' + field"
                                        @change="setCamera(field, $event)" />
                                </div>
                            </div>
                        </div>
                    </details>

                    <!-- Replace with current painting -->
                    <Button type="button" size="sm" variant="secondary" :disabled="!available || busy" @click="capture('replace')">
                        Replace with current painting
                    </Button>

                    <!-- Remove shot -->
                    <Button type="button" size="sm" variant="secondary" @click="removeShot">
                        Remove shot
                    </Button>
                </template>
                <div class="grid grid-cols-3 gap-1">

                    <!-- Preview -->
                    <Button type="button" size="sm" variant="primary" :disabled="!shot || busy" @click="preview">
                        Preview
                    </Button>

                    <!-- Story film -->
                    <Button type="button" size="sm" variant="secondary" :disabled="!shot || busy" @click="saveFile(true)">
                        Story film
                    </Button>

                    <!-- Save story -->
                    <Button type="button" size="sm" variant="secondary" :disabled="!shot || busy" @click="saveFile(false)">
                        Save story
                    </Button>
                </div>
                <details @toggle="!directions && loadDirections()">
                    <summary class="cursor-pointer text-sm">Story directions</summary>
                    <div class="grid gap-2 pt-2">
                        <p v-if="references.size" class="break-all text-xs text-foreground-muted">Available reference IDs · {{ [...references.keys()].join(', ') }}</p>

                        <!-- Story JSON -->
                        <Textarea v-model="directions" aria-label="Story directions JSON" :maxlength="16777216" :spellcheck="false" class="h-32 font-mono text-xs" />
                        <div class="grid grid-cols-3 gap-1">

                            <!-- Load current -->
                            <Button type="button" size="sm" variant="secondary" @click="loadDirections">
                                Load current
                            </Button>

                            <!-- Copy -->
                            <Button type="button" size="sm" variant="secondary" @click="copyDirections">
                                Copy
                            </Button>

                            <!-- Apply -->
                            <Button type="button" size="sm" variant="primary" :disabled="!ready || busy || !directions.trim()" @click="applyDirections">
                                Apply
                            </Button>
                        </div>
                    </div>
                </details>
                <p class="text-xs text-foreground-muted">Open a saved story</p>

                <!-- Open story -->
                <Input
                    id="story-file"
                    type="file"
                    accept=".partigen"
                    :disabled="busy || !ready"
                    aria-label="Open a saved Partigen story"
                    @change="importStory" />
                <p v-if="progress !== null" role="status" class="text-xs">Exporting story · {{ progress }}%</p>

                <!-- Cancel export -->
                <Button v-if="progress !== null" type="button" size="sm" variant="secondary" @click="exporting?.abort()">
                    Cancel export
                </Button>
                <a v-for="output in outputs" :key="output.url" :href="output.url" :download="output.name" class="break-all text-xs underline">Download {{ output.name }}</a>
                <p v-if="message" role="alert" class="text-xs">{{ message }}</p>
            </div>
        </DraggableCard>
    </div>
    <StoryMonitor v-if="monitor" :clip="monitor" @close="closePreview()" @fail="closePreview" />
</template>
